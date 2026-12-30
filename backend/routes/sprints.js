const router = require('express').Router();
const auth = require('../middleware/auth');
const Project = require('../models/Project');
const Item = require('../models/BacklogItem');
const Notification = require('../models/Notification');
const Sprint = require('../models/Sprint');
const { change, round, field, check, visible } = require('../workflow');

router.use(auth);
function access({ role, id, orgId }) {
  const key = {
    'Product Owner': 'productOwnerId',
    'Scrum Master': 'scrumMasterId',
    Developer: 'developers',
  }[role];
  check(key && id && orgId);
  return { organizationId: orgId, [key]: id };
}
const team = (p) =>
  p.developers.map((m) => ({ id: String(m._id), name: m.name, skills: m.skills }));
const snapshot = (i) => ({
  id: String(i._id),
  key: i.storyKey,
  title: i.title,
  points: i.storyPoints,
  priority: i.priority,
  criteria: i.acceptanceCriteria,
  description: i.description,
});
const available = (p) => ({
  projectId: p._id,
  organizationId: p.organizationId,
  status: { $in: ['Ready', 'Backlog'] },
});
router.get('/', async (req, res) => {
  const projects = await Project.find({...access(req.user), finishedAt: null})
    .populate('developers', 'name skills')
    .lean();
  const sprints = await Sprint.find({ projectId: { $in: projects.map((p) => p._id) } })
    .sort({ createdAt: -1 })
    .lean();
  const personal = req.user.role === 'Developer';
  res.json(
    projects.map((p) => {
      const history = sprints.filter((s) => String(s.projectId) === String(p._id));
      const current = history.find((s) => s.open);
      const tasks = history.filter((s) => s.startedAt).flatMap((s) => s.tasks);
      const members = [
        ...new Map(
          [...history.flatMap((s) => s.members), ...team(p)].map((m) => [m.id, m]),
        ).values(),
      ];
      const number = current && round(current);
      return {
        id: p._id,
        name: p.name,
        key: p.key,
        phase: current?.phase,
        due: !!(
          personal &&
          number &&
          !current.answers.some((a) => a.id === req.user.id && a.round === number)
        ),
        members: personal ? [] : members,
        tasks: tasks
          .map((t) => ({
            assignedTo: t.assignedTo,
            status: t.status,
            tester: t.tester,
            reviews: t.reviews.map((r) => ({ id: r.id, result: r.result })),
          }))
          .filter(
            (t) =>
              !personal ||
              t.assignedTo === req.user.id ||
              t.reviews.some((r) => r.id === req.user.id),
          )
          .map((t) =>
            personal
              ? {
                  assignedTo: t.assignedTo === req.user.id ? req.user.id : null,
                  status: t.assignedTo === req.user.id ? t.status : null,
                  reviews: t.reviews.filter((r) => r.id === req.user.id),
                }
              : t,
          ),
      };
    }),
  );
});
router.use('/:id', async (req, res, next) => {
  check(/^[a-f\d]{24}$/i.test(req.params.id), 'Invalid project.', 400);
  req.project = await Project.findOne({ ...access(req.user), _id: req.params.id })
    .populate('developers', 'name skills')
    .lean();
  check(req.project, 'Project unavailable.', 404);
  next();
});
router.get('/:id', async (req, res) => {
  const p = req.project;
  const history = await Sprint.find({ projectId: p._id }).sort({ createdAt: -1 }).lean();
  const items =
    req.user.role === 'Scrum Master' ? await Item.find(available(p)).sort({ order: 1 }).lean() : [];
  const rank = { High: 0, Medium: 1, Low: 2 };
  res.json({
    name: p.name,
    key: p.key,
    weeks: p.sprintDurationWeeks,
    finishedAt: p.finishedAt,
    items: items.sort((a, b) => rank[a.priority] - rank[b.priority]).map(snapshot),
    history: history.map((s) => visible(s, req.user)),
  });
});

// Repeating this operation is safe after an interrupted close on standalone MongoDB.
async function syncItems(s) {
  const closing = s.phase === 'Closing';
  if (!closing && s.phase !== 'Active') return;
  for (const story of s.stories) {
    const done = s.tasks.filter((t) => t.story === story.id).every((t) => t.status === 'Done');
    const status = closing ? (done ? 'Done' : 'Backlog') : 'In Sprint';
    await Item.updateOne(
      { _id: story.id, projectId: s.projectId, status: { $ne: status } },
      { $set: { status } },
    );
  }
  if (closing) {
    s.phase = 'Completed';
    s.open = false;
    await s.save();
    try {
      await require('./retrospectives').createFor(s);
    } catch (error) {
      console.error('Retrospective creation failed', error.message);
    }
  }
}
async function notify(s, ids, message) {
  if (!ids.length) return;
  await Notification.insertMany(
    ids.map((recipientId) => ({
      recipientId,
      organizationId: s.organizationId,
      projectId: s.projectId,
      type: 'GENERAL',
      message: s.name + ' — ' + message,
    })),
  );
}
router.post('/:id', require('../projectCompletion').byProject, async (req, res) => {
  const p = req.project;
  const b = { ...req.body, source: null };
  const filter = { projectId: p._id, open: true };
  if (b.action === 'create') {
    check(req.user.role === 'Scrum Master');
    check(p.developers.length, 'Assign a team first.', 409);
    await Sprint.create({
      facilitatorId: req.user.id,
      projectId: p._id,
      organizationId: p.organizationId,
      name: field(b.name, 80),
      goal: field(b.goal, 400),
      weeks: p.sprintDurationWeeks,
      members: team(p),
    });
    return res.sendStatus(201);
  }
  let s = await Sprint.findOne(filter);
  check(s && s.id === b.sprint, 'Refresh this sprint.', 409);
  if (b.action === 'cancel') {
    check(req.user.role === 'Scrum Master' && s.phase === 'Planning');
    await Sprint.deleteOne({ ...filter, _id: s._id, __v: s.__v });
    return res.sendStatus(204);
  }
  if (b.action === 'addStory') {
    check(typeof b.story === 'string' && /^[a-f\d]{24}$/i.test(b.story));
    const item = await Item.findOne({ ...available(p), _id: b.story });
    if (item) b.source = snapshot(item);
  }
  if (b.action === 'start') {
    const items = await Item.find({ ...available(p), _id: { $in: s.stories.map((i) => i.id) } });
    check(items.length === s.stories.length, 'Remove unavailable stories first.', 409);
    s.stories = items.map(snapshot);
  }
  // Re-evaluate independent submissions against the latest revision after a concurrent save.
  for (let attempt = 0; ; attempt++) {
    change(s, b, req.user);
    for (const key of ['tasks', 'answers', 'stories']) s.markModified(key);
    try {
      await s.save();
      break;
    } catch (error) {
      if (
        error.name !== 'VersionError' ||
        !['answer', 'claim', 'test', 'begin', 'reject', 'approve'].includes(b.action) ||
        attempt >= 4
      )
        throw error;
      s = await Sprint.findOne({ ...filter, _id: b.sprint });
      check(s, 'The sprint has closed.', 409);
    }
  }
  if (['start', 'close'].includes(b.action)) await syncItems(s);
  if (['start', 'close'].includes(b.action)) require('./retrospectives').announceBacklog(p.productOwnerId, p._id);
  const t = s.tasks.find((t) => t.id === b.task);
  try {
    if (b.action === 'start')
      await notify(
        s,
        s.members.map((m) => m.id),
        'The sprint has started. Open your board.',
      );
    if (b.action === 'test') await notify(s, [t.tester], 'Ready for testing: ' + t.title);
    if (b.action === 'reject')
      await notify(s, [t.assignedTo], t.title + ' returned: ' + t.reviews.at(-1).note);
    if (b.action === 'approve') await notify(s, [t.assignedTo], t.title + ' passed testing.');
  } catch (error) {
    console.error('Notification failed', error.message);
  }
  res.sendStatus(204);
});
router.use((err, req, res, next) => {
  if (err.code === 11000 || err.name === 'VersionError')
    return res
      .status(409)
      .json({ message: 'The sprint changed. Review the latest state and try again.' });
  if (!err.status) console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.status ? err.message : 'Could not process this sprint.' });
});

async function tick() {
  const open = await Sprint.find({ phase: { $in: ['Active', 'Closing'] } });
  for (const s of open) {
    try {
      if (s.phase === 'Closing') {
        await syncItems(s);
        continue;
      }
      const number = round(s);
      if (number <= s.notified) continue;
      const pending = s.members.filter(
        (m) => !s.answers.some((a) => a.round === number && a.id === m.id),
      );
      await Promise.all(
        pending.map((m) =>
          Notification.updateOne(
            { eventKey: s.id + '-' + number + '-' + m.id },
            {
              $setOnInsert: {
                recipientId: m.id,
                organizationId: s.organizationId,
                projectId: s.projectId,
                type: 'GENERAL',
                message: s.name + ' — Daily Scrum #' + number + ' is open. Submit your update.',
              },
            },
            { upsert: true },
          ),
        ),
      );
      await Sprint.updateOne({ _id: s._id }, { $max: { notified: number } });
    } catch (error) {
      console.error(error.message);
    }
  }
}
router.schedule = async () => {
  await Promise.all([Sprint.init(), Notification.init()]);
  for (const s of await Sprint.find({ phase: 'Active' })) await syncItems(s);
  async function poll() {
    try {
      await tick();
    } catch (error) {
      console.error(error.message);
    } finally {
      setTimeout(poll, 10000).unref();
    }
  }
  poll();
};
module.exports = router;
