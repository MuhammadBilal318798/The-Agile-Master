const completion = require('../projectCompletion');
const Sprint = require('../models/Sprint');
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const Project = require('../models/Project');
const BacklogItem = require('../models/BacklogItem');

const ALLOWED_TYPES = ['User Story', 'Bug', 'Technical Task', 'Spike'];
const ALLOWED_PRIORITIES = ['High', 'Medium', 'Low'];
const ALLOWED_STORY_POINTS = [1, 2, 3, 5, 8, 13, 21];
const ALLOWED_STATUSES = ['Backlog', 'Ready', 'In Sprint', 'Done'];

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const sanitizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
};

// Verify that the logged-in user can access the given project
const getAccessibleProject = async (projectId, user, requireOwner = false) => {
  if (!isValidObjectId(projectId)) {
    return { error: { status: 400, message: 'Invalid project ID.' } };
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId: user.orgId
  })
    .populate('productOwnerId', 'name email role')
    .populate('scrumMasterId', 'name email role')
    .populate('developers', 'name email role skills');

  if (!project) {
    return { error: { status: 404, message: 'Project not found.' } };
  }

  const isOwner =
    user.role === 'Product Owner' && project.productOwnerId?._id.toString() === user.id;

  if (requireOwner) {
    if (!isOwner) {
      return {
        error: {
          status: 403,
          message: 'Access denied. Only the project Product Owner can modify the product backlog.'
        }
      };
    }
    return { project, isOwner };
  }

  const isScrumMaster =
    user.role === 'Scrum Master' && project.scrumMasterId?._id.toString() === user.id;
  const isDeveloper =
    user.role === 'Developer' &&
    project.developers.some((dev) => dev._id.toString() === user.id);

  if (!isOwner && !isScrumMaster && !isDeveloper) {
    return { error: { status: 403, message: 'You do not have access to this project backlog.' } };
  }

  return { project, isOwner };
};

// 1. GET ALL BACKLOG ITEMS FOR A PROJECT (PO, assigned SM, or assigned Developer)
router.get('/project/:projectId', auth, async (req, res) => {
  try {
    const access = await getAccessibleProject(req.params.projectId, req.user, false);
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const items = await BacklogItem.find({
      projectId: access.project._id,
      organizationId: req.user.orgId
    })
      .populate('createdBy', 'name email role')
      .sort({ order: 1, createdAt: 1 });

    res.json({
      project: { ...access.project.toObject(), openSprint: Boolean(await Sprint.exists({projectId:access.project._id, open:true})) },
      items,
      canEdit: access.isOwner && !access.project.finishedAt
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE A BACKLOG ITEM (Owning Product Owner only)
router.post('/project/:projectId', auth, completion.byProject, async (req, res) => {
  try {
    const access = await getAccessibleProject(req.params.projectId, req.user, true);
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const { title, description, acceptanceCriteria, priority, storyPoints, type, status, tags } =
      req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Title is required.' });
    }

    const itemType = ALLOWED_TYPES.includes(type) ? type : 'User Story';
    const itemPriority = ALLOWED_PRIORITIES.includes(priority) ? priority : 'Medium';
    const itemStatus = ALLOWED_STATUSES.includes(status) ? status : 'Backlog';

    let itemStoryPoints = null;
    if (storyPoints !== null && storyPoints !== undefined && storyPoints !== '') {
      const parsed = Number(storyPoints);
      if (!ALLOWED_STORY_POINTS.includes(parsed)) {
        return res.status(400).json({
          message: `Story points must be one of: ${ALLOWED_STORY_POINTS.join(', ')}.`
        });
      }
      itemStoryPoints = parsed;
    }

    // Compute next sequential storyNumber and order within this project
    const [lastNumberItem, lastOrderItem] = await Promise.all([
      BacklogItem.findOne({ projectId: access.project._id }).sort({ storyNumber: -1 }).select('storyNumber'),
      BacklogItem.findOne({ projectId: access.project._id }).sort({ order: -1 }).select('order')
    ]);

    const nextStoryNumber = lastNumberItem ? lastNumberItem.storyNumber + 1 : 1;
    const nextOrder = lastOrderItem ? lastOrderItem.order + 1 : 0;

    const backlogItem = new BacklogItem({
      projectId: access.project._id,
      organizationId: req.user.orgId,
      createdBy: req.user.id,
      storyNumber: nextStoryNumber,
      storyKey: `${access.project.key}-${nextStoryNumber}`,
      type: itemType,
      title: title.trim(),
      description: description ? description.trim() : '',
      acceptanceCriteria: sanitizeStringArray(acceptanceCriteria),
      priority: itemPriority,
      storyPoints: itemStoryPoints,
      status: itemStatus,
      tags: sanitizeStringArray(tags),
      order: nextOrder
    });

    await backlogItem.save();
    const populatedItem = await BacklogItem.findById(backlogItem._id).populate(
      'createdBy',
      'name email role'
    );

    res.status(201).json(populatedItem);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. REORDER BACKLOG ITEMS FOR PRIORITIZATION (Owning Product Owner only)
router.put('/project/:projectId/reorder', auth, completion.byProject, async (req, res) => {
  try {
    const access = await getAccessibleProject(req.params.projectId, req.user, true);
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ message: 'orderedIds array is required.' });
    }

    if (orderedIds.some((id) => !isValidObjectId(id))) {
      return res.status(400).json({ message: 'Invalid backlog item ID provided.' });
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: {
          _id: id,
          projectId: access.project._id,
          organizationId: req.user.orgId
        },
        update: { $set: { order: index } }
      }
    }));

    await BacklogItem.bulkWrite(bulkOps);

    const updatedItems = await BacklogItem.find({
      projectId: access.project._id,
      organizationId: req.user.orgId
    })
      .populate('createdBy', 'name email role')
      .sort({ order: 1, createdAt: 1 });

    res.json({ items: updatedItems, message: 'Backlog priority order saved.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. UPDATE A BACKLOG ITEM (Owning Product Owner only)
router.put('/:id', auth, completion.byItem, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid backlog item ID.' });
    }

    const item = await BacklogItem.findOne({
      _id: req.params.id,
      organizationId: req.user.orgId
    });

    if (!item) {
      return res.status(404).json({ message: 'Backlog item not found.' });
    }

    const access = await getAccessibleProject(item.projectId, req.user, true);
    if (!access.error && await Sprint.exists({projectId:item.projectId,open:true,'stories.id':String(item._id)})) {
      return res.status(409).json({message:'Remove this item from sprint planning or complete the sprint first.'});
    }
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const { title, description, acceptanceCriteria, priority, storyPoints, type, status, tags } =
      req.body;

    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ message: 'Title cannot be empty.' });
      item.title = title.trim();
    }

    if (description !== undefined) {
      item.description = description.trim();
    }

    if (acceptanceCriteria !== undefined) {
      item.acceptanceCriteria = sanitizeStringArray(acceptanceCriteria);
    }

    if (type !== undefined) {
      if (!ALLOWED_TYPES.includes(type)) {
        return res.status(400).json({ message: 'Invalid backlog item type.' });
      }
      item.type = type;
    }

    if (priority !== undefined) {
      if (!ALLOWED_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: 'Priority must be High, Medium, or Low.' });
      }
      item.priority = priority;
    }

    if (status !== undefined) {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid backlog item status.' });
      }
      item.status = status;
    }

    if (storyPoints !== undefined) {
      if (storyPoints === null || storyPoints === '') {
        item.storyPoints = null;
      } else {
        const parsed = Number(storyPoints);
        if (!ALLOWED_STORY_POINTS.includes(parsed)) {
          return res.status(400).json({
            message: `Story points must be one of: ${ALLOWED_STORY_POINTS.join(', ')}.`
          });
        }
        item.storyPoints = parsed;
      }
    }

    if (tags !== undefined) {
      item.tags = sanitizeStringArray(tags);
    }

    await item.save();
    const populatedItem = await BacklogItem.findById(item._id).populate(
      'createdBy',
      'name email role'
    );

    res.json(populatedItem);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. DELETE A BACKLOG ITEM (Owning Product Owner only)
router.delete('/:id', auth, completion.byItem, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid backlog item ID.' });
    }

    const item = await BacklogItem.findOne({
      _id: req.params.id,
      organizationId: req.user.orgId
    });

    if (!item) {
      return res.status(404).json({ message: 'Backlog item not found.' });
    }

    const access = await getAccessibleProject(item.projectId, req.user, true);
    if (!access.error && await Sprint.exists({projectId:item.projectId,open:true,'stories.id':String(item._id)})) {
      return res.status(409).json({message:'Remove this item from sprint planning or complete the sprint first.'});
    }
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    await item.deleteOne();
    res.json({ message: `Backlog item "${item.storyKey}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
