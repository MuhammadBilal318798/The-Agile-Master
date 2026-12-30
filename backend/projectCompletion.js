const Project = require('./models/Project');
const Sprint = require('./models/Sprint');
const Item = require('./models/BacklogItem');
const User = require('./models/User');
const Notification = require('./models/Notification');
const Retro = require('./models/Retrospective');

// Serialize project changes in this single Express process, including backlog and sprint writes.
const queues = new Map();
function editable(resolve) {
  return async (req, res, next) => {
    const key = String(await resolve(req)).toLowerCase();
    if (!/^[a-f0-9]{24}$/.test(key))
      return res.status(400).json({ message: 'Invalid project or item.' });
    const previous = queues.get(key);
    let release;
    const gate = new Promise((done) => {
      release = done;
    });
    queues.set(key, gate);
    await previous;
    function unlock() {
      if (queues.get(key) === gate) queues.delete(key);
      release();
    }
    if (res.destroyed) {
      unlock();
      return;
    }
    res.once('finish', unlock);
    res.once('close', unlock);
    try {
      if (
        await Project.exists({
          _id: key,
          organizationId: req.user.orgId,
          finishedAt: { $ne: null },
        })
      )
        return res
          .status(409)
          .json({ message: 'This project has been finished and is read-only.' });
      next();
    } catch (error) {
      next(error);
    }
  };
}
const byProject = editable((req) => req.params.projectId || req.params.id);
const byItem = editable(async (req) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return null;
  return (
    await Item.findOne({ _id: req.params.id, organizationId: req.user.orgId }).select('projectId')
  )?.projectId;
});
function reason(total, done, open) {
  if (!total) return 'Add backlog items before finishing this project.';
  if (done !== total) return total - done + ' backlog item(s) remaining.';
  if (open) return 'Complete the current sprint or cancel the draft plan first.';
  return '';
}
function contributions(p, users, items, sprints, meetings) {
  const rows = new Map();
  const member = (id) => rows.get(String(id));
  for (const u of users) {
    const skills = Array.isArray(u.skills) ? u.skills : [];
    const roles = new Set();
    if (u.role !== 'Developer') roles.add(u.role);
    else {
      if (skills.includes('QA / Software Tester')) roles.add('QA Tester');
      if (!roles.size || skills.length > 1) roles.add('Developer');
    }
    rows.set(String(u._id), {
      id: String(u._id),
      name: u.name,
      roles,
      skills,
      created: [],
      sprints: [],
      tasks: [],
      reviews: [],
      updates: 0,
    });
  }
  for (const item of items)
    member(item.createdBy)?.created.push(item.storyKey + ' · ' + item.title);
  for (const s of sprints) {
    const meeting = meetings.find((m) => String(m._id) === String(s._id));
    const lead = member(
      s.facilitatorId || meeting?.people.find((m) => m.role === 'Scrum Master')?.id,
    );
    if (lead) {
      lead.sprints.push(s.name);
      lead.roles.add('Scrum Master');
    }
    for (const m of s.members) {
      const row = member(m.id);
      if (!row) continue;
      row.sprints.push(s.name);
      if (m.skills?.includes('QA / Software Tester')) row.roles.add('QA Tester');
    }
    for (const answer of s.answers) {
      const row = member(answer.id);
      if (row) row.updates++;
    }
    for (const t of s.tasks) {
      const title = s.name + ' · ' + t.title;
      const author = member(t.assignedTo);
      if (author) {
        author.roles.add('Developer');
        author.tasks.push({ title, status: t.status });
      }
      for (const review of t.reviews || []) {
        const tester = member(review.id);
        if (tester) {
          tester.roles.add('QA Tester');
          tester.reviews.push({ title, status: review.result });
        }
      }
    }
  }
  return [...rows.values()].map((row) => ({
    ...row,
    roles: [...row.roles],
    finishedBy: row.id === String(p.productOwnerId),
    activities: [
      row.id === String(p.productOwnerId) && 'Finished the project',
      row.created.length && 'Created backlog items',
      row.roles.has('Scrum Master') && row.sprints.length && 'Facilitated sprints',
      row.tasks.length && 'Developed tasks',
      row.reviews.length && 'Reviewed tasks',
      row.updates && 'Submitted stand-up updates',
    ].filter(Boolean),
  }));
}
async function finish(req, res) {
  if (req.user.role !== 'Product Owner')
    return res.status(403).json({ message: 'Only the Product Owner can finish this project.' });
  const filter = {
    _id: req.params.id,
    organizationId: req.user.orgId,
    productOwnerId: req.user.id,
    finishedAt: null,
  };
  const p = await Project.findOne(filter).lean();
  if (!p) return res.status(404).json({ message: 'Project unavailable.' });
  const scope = { projectId: p._id, organizationId: p.organizationId };
  const [items, sprints, meetings, assigned] = await Promise.all([
    Item.find(scope).select('title storyKey createdBy status').lean(),
    Sprint.find(scope).sort({ createdAt: 1 }).lean(),
    Retro.find(scope).select('people').lean(),
    Notification.distinct('recipientId', { ...scope, type: 'PROJECT_ASSIGNMENT' }),
  ]);
  const blocked = reason(
    items.length,
    items.filter((i) => i.status === 'Done').length,
    sprints.some((s) => s.open),
  );
  if (blocked) return res.status(409).json({ message: blocked });
  const ids = [
    p.productOwnerId,
    p.scrumMasterId,
    ...p.developers,
    ...assigned,
    ...items.map((i) => i.createdBy),
    ...sprints.flatMap((s) => [s.facilitatorId, ...s.members.map((m) => m.id)]),
    ...meetings.flatMap((m) => m.people.map((a) => a.id)),
  ].filter(Boolean);
  const users = await User.find({ _id: { $in: ids }, organizationId: p.organizationId })
    .select('name role skills')
    .lean();
  const members = contributions(p, users, items, sprints, meetings);
  for (const m of members) if (!m.activities.length) m.activities.push('Project team member');
  const history = {
    members,
    items: items.length,
    sprints: sprints.length,
    tasks: sprints.flatMap((s) => s.tasks).filter((t) => t.status === 'Done').length,
  };
  const result = await Project.updateOne(filter, {
    $set: { finishedAt: new Date(), status: 'Completed', history },
  });
  if (!result.modifiedCount) return res.status(409).json({ message: 'Project already finished.' });
  try {
    await Notification.insertMany(
      members.map((m) => ({
        ...scope,
        recipientId: m.id,
        senderId: req.user.id,
        type: 'GENERAL',
        eventKey: 'finished-' + p._id + '-' + m.id,
        message:
          'Congratulations! ' +
          p.name +
          ' is complete. View your contributions in Project History.',
      })),
      { ordered: false },
    );
  } catch (err) {
    console.error('Project completion notifications', err.message);
  }
  const meetingsRouter = require('./routes/retrospectives');
  for (const m of members) meetingsRouter.announceCompletion(m.id, p._id);
  res.json({ message: 'Project finished successfully.' });
}
function historyFilter(user) {
  return { organizationId: user.orgId, finishedAt: { $ne: null }, 'history.members.id': user.id };
}
async function history(req, res) {
  const projects = await Project.find(historyFilter(req.user))
    .select(
      'key name startDate finishedAt productOwnerId scrumMasterId developers +history +acknowledgedBy',
    )
    .sort({ finishedAt: -1 })
    .lean();
  res.json(
    projects.map((p) => ({
      id: p._id,
      name: p.name,
      key: p.key,
      startDate: p.startDate,
      finishedAt: p.finishedAt,
      currentMember: [p.productOwnerId, p.scrumMasterId, ...p.developers].some(
        (id) => String(id) === req.user.id,
      ),
      pending: !p.acknowledgedBy?.includes(req.user.id),
      items: p.history.items,
      sprints: p.history.sprints,
      tasks: p.history.tasks,
      members: p.history.members.map((m) => {
        if (m.id === req.user.id || req.user.role !== 'Developer') return m;
        return {
          id: m.id,
          name: m.name,
          roles: m.roles,
          activities: m.activities,
          finishedBy: m.finishedBy,
        };
      }),
    })),
  );
}
async function acknowledge(req, res) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.sendStatus(400);
  const result = await Project.updateOne(
    { ...historyFilter(req.user), _id: req.params.id },
    { $addToSet: { acknowledgedBy: req.user.id } },
    { timestamps: false },
  );
  res.sendStatus(result.matchedCount ? 204 : 404);
}
module.exports = { byProject, byItem, reason, contributions, finish, history, acknowledge };
