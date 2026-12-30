const Sprint = require('../models/Sprint');
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const Project = require('../models/Project');
const User = require('../models/User');
const Notification = require('../models/Notification');
const BacklogItem = require('../models/BacklogItem');

const QA_SKILL = 'QA / Software Tester';

const populateProject = (query) =>
  query
    .populate('productOwnerId', 'name email role')
    .populate('scrumMasterId', 'name email role')
    .populate('developers', 'name email role skills');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const completion = require('../projectCompletion');
router.get('/history', auth, completion.history);
router.post('/:id/acknowledge', auth, completion.acknowledge);
router.post('/:id/finish', auth, completion.byProject, completion.finish);

// 1. CREATE A NEW PROJECT (Product Owner only)
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'Product Owner') {
      return res.status(403).json({ message: 'Access denied. Product Owners only.' });
    }

    const { name, key, description, status, startDate, targetEndDate, sprintDurationWeeks } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Project name is required.' });
    }
    if (!key || !key.trim()) {
      return res.status(400).json({ message: 'Project key is required.' });
    }

    const normalizedKey = key.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!normalizedKey) {
      return res.status(400).json({ message: 'Project key must contain letters or numbers.' });
    }

    if (startDate && targetEndDate && new Date(targetEndDate) < new Date(startDate)) {
      return res.status(400).json({ message: 'Target end date cannot be before start date.' });
    }

    const duration = Number(sprintDurationWeeks) || 2;
    if (duration < 1 || duration > 4) {
      return res.status(400).json({ message: 'Sprint duration must be between 1 and 4 weeks.' });
    }

    const allowedStatuses = ['Planning', 'Active', 'On Hold'];
    if (status === 'Completed') return res.status(400).json({message: 'Use Finish Project after completing the backlog.'});
    const projectStatus = allowedStatuses.includes(status) ? status : 'Planning';

    const existingKey = await Project.findOne({
      organizationId: req.user.orgId,
      key: normalizedKey
    });
    if (existingKey) {
      return res.status(400).json({ message: `Project key "${normalizedKey}" is already in use in your organization.` });
    }

    const project = new Project({
      name: name.trim(),
      key: normalizedKey,
      description: description ? description.trim() : '',
      status: projectStatus,
      startDate: startDate || null,
      targetEndDate: targetEndDate || null,
      sprintDurationWeeks: duration,
      organizationId: req.user.orgId,
      productOwnerId: req.user.id
    });

    await project.save();
    const populatedProject = await populateProject(Project.findById(project._id));

    res.status(201).json(populatedProject);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'A project with this key already exists in your organization.' });
    }
    res.status(500).json({ message: err.message });
  }
});

// 2. GET PROJECTS FOR THE LOGGED-IN USER
router.get('/', auth, async (req, res) => {
  try {
    let filter = { organizationId: req.user.orgId, finishedAt: null };

    if (req.user.role === 'Product Owner') {
      filter.productOwnerId = req.user.id;
    } else if (req.user.role === 'Scrum Master') {
      filter.scrumMasterId = req.user.id;
    } else {
      filter.developers = req.user.id;
    }

    const projects = await populateProject(Project.find(filter).sort({ createdAt: -1 }));

    // Attach backlog item count to each project card
    const projectIds = projects.map((proj) => proj._id);
    const counts = await BacklogItem.aggregate([
      { $match: { projectId: { $in: projectIds } } },
      { $group: { _id: '$projectId', count: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] } } } }
    ]);
    const countMap = new Map(counts.map(entry => [String(entry._id), entry]));
    const open = new Set((await Sprint.distinct('projectId', {projectId: {$in: projectIds}, open: true})).map(String));
    const projectsWithCounts = projects.map(proj => {
      const {count = 0, done = 0} = countMap.get(proj.id) || {};
      return {
        ...proj.toObject(), backlogCount: count, doneCount: done,
        finishBlocked: completion.reason(count, done, open.has(proj.id))
      };
    });

    res.json(projectsWithCounts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. UPDATE PROJECT DETAILS (Owning Product Owner only)
router.put('/:id', auth, completion.byProject, async (req, res) => {
  try {
    if (req.user.role !== 'Product Owner') {
      return res.status(403).json({ message: 'Access denied. Product Owners only.' });
    }
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid project ID.' });
    }

    const project = await Project.findOne({
      _id: req.params.id,
      organizationId: req.user.orgId,
      productOwnerId: req.user.id
    });

    if (!project) {
      return res.status(404).json({ message: 'Project not found or you do not own this project.' });
    }

    const { name, key, description, status, startDate, targetEndDate, sprintDurationWeeks } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: 'Project name cannot be empty.' });
      project.name = name.trim();
    }

    if (key !== undefined) {
      const normalizedKey = key.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!normalizedKey) {
        return res.status(400).json({ message: 'Project key must contain letters or numbers.' });
      }
      if (normalizedKey !== project.key) {
        const existingKey = await Project.findOne({
          organizationId: req.user.orgId,
          key: normalizedKey,
          _id: { $ne: project._id }
        });
        if (existingKey) {
          return res.status(400).json({ message: `Project key "${normalizedKey}" is already in use in your organization.` });
        }
        project.key = normalizedKey;
      }
    }

    if (description !== undefined) {
      project.description = description.trim();
    }

    if (status !== undefined) {
      const allowedStatuses = ['Planning', 'Active', 'On Hold'];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid project status.' });
      }
      project.status = status;
    }

    const nextStartDate = startDate !== undefined ? (startDate || null) : project.startDate;
    const nextEndDate = targetEndDate !== undefined ? (targetEndDate || null) : project.targetEndDate;
    if (nextStartDate && nextEndDate && new Date(nextEndDate) < new Date(nextStartDate)) {
      return res.status(400).json({ message: 'Target end date cannot be before start date.' });
    }
    project.startDate = nextStartDate;
    project.targetEndDate = nextEndDate;

    if (sprintDurationWeeks !== undefined) {
      const duration = Number(sprintDurationWeeks);
      if (Number.isNaN(duration) || duration < 1 || duration > 4) {
        return res.status(400).json({ message: 'Sprint duration must be between 1 and 4 weeks.' });
      }
      project.sprintDurationWeeks = duration;
    }

    await project.save();
    const populatedProject = await populateProject(Project.findById(project._id));
    res.json(populatedProject);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'A project with this key already exists in your organization.' });
    }
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE A PROJECT (Owning Product Owner only)
router.delete('/:id', auth, completion.byProject, async (req, res) => {
  try {
    if (req.user.role !== 'Product Owner') {
      return res.status(403).json({ message: 'Access denied. Product Owners only.' });
    }
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid project ID.' });
    }

    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.user.orgId,
      productOwnerId: req.user.id
    });

    if (!project) {
      return res.status(404).json({ message: 'Project not found or you do not own this project.' });
    }

    await Promise.all([
      require('../models/Retrospective').deleteMany({ projectId: project._id }),
      Sprint.deleteMany({ projectId: project._id }),
      Notification.deleteMany({ projectId: project._id }),
      BacklogItem.deleteMany({ projectId: project._id })
    ]);
    res.json({ message: `Project "${project.name}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. GET AVAILABLE MEMBERS SPLIT INTO READY VS INDULGED (Owning Product Owner only)
router.get('/:id/available-members', auth, async (req, res) => {
  try {
    if (req.user.role !== 'Product Owner') {
      return res.status(403).json({ message: 'Access denied. Product Owners only.' });
    }
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid project ID.' });
    }

    const currentProject = await Project.findOne({
      _id: req.params.id,
      organizationId: req.user.orgId,
      productOwnerId: req.user.id
    });

    if (!currentProject) {
      return res.status(404).json({ message: 'Project not found or you do not own this project.' });
    }

    // Fetch all active Scrum Masters and Developers in the organization
    const members = await User.find({
      organizationId: req.user.orgId,
      status: 'active',
      role: { $in: ['Scrum Master', 'Developer'] }
    })
      .select('name email role skills')
      .sort({ name: 1 });

    // Fetch all other projects in the organization to determine workload
    const otherProjects = await Project.find({
      organizationId: req.user.orgId,
      finishedAt: null,
      _id: { $ne: currentProject._id }
    }).select('name key scrumMasterId developers');

    const currentDevSet = new Set(currentProject.developers.map((id) => id.toString()));
    const currentSmId = currentProject.scrumMasterId ? currentProject.scrumMasterId.toString() : null;

    const projectMap = new Map();

    for (const proj of otherProjects) {
      if (proj.scrumMasterId) {
        const smKey = proj.scrumMasterId.toString();
        if (!projectMap.has(smKey)) projectMap.set(smKey, []);
        projectMap.get(smKey).push({
          _id: proj._id,
          name: proj.name,
          key: proj.key,
          role: 'Scrum Master'
        });
      }
      for (const devId of proj.developers) {
        const devKey = devId.toString();
        if (!projectMap.has(devKey)) projectMap.set(devKey, []);
        projectMap.get(devKey).push({
          _id: proj._id,
          name: proj.name,
          key: proj.key,
          role: 'Developer'
        });
      }
    }

    const enrichedMembers = members.map((member) => {
      const id = member._id.toString();
      const memberOtherProjects = projectMap.get(id) || [];
      const isCurrentMember = id === currentSmId || currentDevSet.has(id);

      return {
        _id: member._id,
        name: member.name,
        email: member.email,
        role: member.role,
        skills: member.skills || [],
        otherProjects: memberOtherProjects,
        isIndulged: memberOtherProjects.length > 0,
        isCurrentMember
      };
    });

    res.json({
      scrumMasters: enrichedMembers.filter((m) => m.role === 'Scrum Master'),
      developers: enrichedMembers.filter((m) => m.role === 'Developer')
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 6. ASSIGN OR UPDATE PROJECT TEAM (Owning Product Owner only)
router.put('/:id/team', auth, completion.byProject, async (req, res) => {
  try {
    if (req.user.role !== 'Product Owner') {
      return res.status(403).json({ message: 'Access denied. Product Owners only.' });
    }
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid project ID.' });
    }

    const project = await Project.findOne({
      _id: req.params.id,
      organizationId: req.user.orgId,
      productOwnerId: req.user.id
    });

    if (!project) {
      return res.status(404).json({ message: 'Project not found or you do not own this project.' });
    }

    if (await Sprint.exists({ projectId: project._id, open: true })) {
      return res.status(409).json({message: 'Complete the sprint or cancel planning before changing the team.'});
    }

    const { scrumMasterId, developerIds } = req.body;

    if (!scrumMasterId || !isValidObjectId(scrumMasterId)) {
      return res.status(400).json({ message: 'Please select a Scrum Master for the project.' });
    }

    if (!Array.isArray(developerIds) || developerIds.length === 0) {
      return res.status(400).json({ message: 'Please select at least one Developer for the project.' });
    }

    const uniqueDevIds = [...new Set(developerIds.map((id) => String(id)))];
    if (uniqueDevIds.some((id) => !isValidObjectId(id))) {
      return res.status(400).json({ message: 'Invalid developer ID provided.' });
    }

    // Validate Scrum Master belongs to the organization and is active
    const scrumMaster = await User.findOne({
      _id: scrumMasterId,
      organizationId: req.user.orgId,
      status: 'active',
      role: 'Scrum Master'
    }).select('name role');

    if (!scrumMaster) {
      return res.status(400).json({ message: 'Selected Scrum Master must be an active Scrum Master in your organization.' });
    }

    // Validate Developers belong to the organization and are active
    const selectedDevelopers = await User.find({
      _id: { $in: uniqueDevIds },
      organizationId: req.user.orgId,
      status: 'active',
      role: 'Developer'
    }).select('name role skills');

    if (selectedDevelopers.length !== uniqueDevIds.length) {
      return res.status(400).json({ message: 'All selected developers must be active Developers in your organization.' });
    }

    // Ensure at least one Developer has the QA / Software Tester skill
    const hasTester = selectedDevelopers.some(
      (dev) => Array.isArray(dev.skills) && dev.skills.includes(QA_SKILL)
    );
    if (!hasTester) {
      return res.status(400).json({
        message: 'At least one Developer with the "QA / Software Tester" skill is required on the team.'
      });
    }

    // Determine newly added members before saving
    const previousSmId = project.scrumMasterId ? project.scrumMasterId.toString() : null;
    const previousDevIds = new Set(project.developers.map((id) => id.toString()));

    const isNewScrumMaster = previousSmId !== scrumMaster._id.toString();
    const newlyAddedDevelopers = selectedDevelopers.filter(
      (dev) => !previousDevIds.has(dev._id.toString())
    );

    project.scrumMasterId = scrumMaster._id;
    project.developers = selectedDevelopers.map((dev) => dev._id);
    await project.save();

    // Send notifications to newly added members
    const poUser = await User.findById(req.user.id).select('name');
    const poName = poUser ? poUser.name : 'Product Owner';
    const notifications = [];

    if (isNewScrumMaster) {
      notifications.push({
        recipientId: scrumMaster._id,
        organizationId: req.user.orgId,
        senderId: req.user.id,
        projectId: project._id,
        type: 'PROJECT_ASSIGNMENT',
        message: `You have been selected by Product Owner ${poName} to join project "${project.name}" as a Scrum Master.`
      });
    }

    for (const dev of newlyAddedDevelopers) {
      notifications.push({
        recipientId: dev._id,
        organizationId: req.user.orgId,
        senderId: req.user.id,
        projectId: project._id,
        type: 'PROJECT_ASSIGNMENT',
        message: `You have been selected by Product Owner ${poName} to join project "${project.name}" as a Developer.`
      });
    }

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    const populatedProject = await populateProject(Project.findById(project._id));

    res.json({
      project: populatedProject,
      notificationsSent: notifications.length,
      message:
        notifications.length > 0
          ? `Team updated successfully. ${notifications.length} member(s) notified.`
          : 'Team updated successfully.'
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
