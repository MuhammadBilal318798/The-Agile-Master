const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const Retro = require('../models/Retrospective');
const Sprint = require('../models/Sprint');
const Project = require('../models/Project');
const Notification = require('../models/Notification');
const { check } = require('../workflow');
const { view, apply, enter } = require('../retroRules');
let io;
const room = (id) => 'retro:' + id;
const personal = (id) => 'person:' + id;
const filter = (user) => ({ organizationId: user.orgId, 'people.id': user.id });
const valid = (id) => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
function update(r, list = false) {
  io?.to(room(r.id)).emit('refresh');
  if (list) for (const p of r.people) io?.to(personal(p.id)).emit('inbox');
}
async function alertPeople(r, event, text) {
  update(r, true);
  await Notification.bulkWrite(
    r.people.map((p) => ({
      updateOne: {
        filter: { eventKey: 'retro-' + r.id + '-' + event + '-' + p.id },
        update: {
          $setOnInsert: {
            recipientId: p.id,
            projectId: r.projectId,
            organizationId: r.organizationId,
            type: 'GENERAL',
            message: r.project + ' / ' + r.sprint + ' — ' + text,
            isRead: false,
          },
        },
        upsert: true,
      },
    })),
  );
}
router.createFor = async (s) => {
  const p = await Project.findById(s.projectId)
    .populate('scrumMasterId productOwnerId', 'name')
    .lean();
  if (!p?.scrumMasterId || !p.productOwnerId) return;
  const lead = (user, role) => ({ id: String(user._id), name: user.name, role });
  const people = [
    lead(p.scrumMasterId, 'Scrum Master'),
    lead(p.productOwnerId, 'Product Owner'),
    ...s.members.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.skills?.includes('QA / Software Tester')
        ? m.skills.length > 1
          ? 'Developer / QA'
          : 'QA Tester'
        : 'Developer',
    })),
  ];
  const count = s.members.length * Math.floor((s.closedAt - s.startedAt) / s.interval);
  const done = s.stories.filter((i) =>
    s.tasks.filter((t) => t.story === i.id).every((t) => t.status === 'Done'),
  ).length;
  const completed = s.tasks.filter((t) => t.status === 'Done').length;
  const summary = {
    'Sprint duration': s.weeks + (s.weeks === 1 ? ' week' : ' weeks'),
    Started: s.startedAt.toISOString().slice(0, 10),
    Closed: s.closedAt.toISOString().slice(0, 10),
    Stories: s.stories.length,
    'Completed stories': done,
    'Incomplete stories': s.stories.length - done,
    Tasks: s.tasks.length,
    'Completed tasks': completed,
    'Rejected reviews': s.tasks.flatMap((t) => t.reviews).filter((r) => r.result === 'Rejected')
      .length,
    'Stand-up participation': count
      ? Math.round((100 * s.answers.length) / count) + '%'
      : 'No sessions',
    'Task completion': s.tasks.length
      ? Math.round((100 * completed) / s.tasks.length) + '%'
      : 'No tasks',
  };
  const r = await Retro.findOneAndUpdate(
    { _id: s._id },
    {
      $setOnInsert: {
        projectId: s.projectId,
        organizationId: s.organizationId,
        people,
        project: p.name,
        sprint: s.name,
        summary,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  if (r.phase === 'Pending')
    await alertPeople(r, 'invite', 'Sprint completed. Join the retrospective.');
};
async function mutate(id, user, fn) {
  for (let attempt = 0; ; attempt++) {
    const r = await Retro.findOne({ _id: id, ...filter(user) });
    check(r, 'Meeting unavailable.', 404);
    const save = await fn(r);
    if (save === false) return r;
    for (const key of ['notes', 'messages', 'actions']) r.markModified(key);
    try {
      await r.save();
      return r;
    } catch (e) {
      if (e.name !== 'VersionError' || attempt >= 8) throw e;
    }
  }
}
async function scheduled() {
  for (const row of await Retro.find({
    phase: 'Pending',
    scheduledAt: { $lte: new Date(), $ne: null },
  })) {
    enter(row, 'Feedback', Date.now());
    try {
      await row.save();
      await alertPeople(row, 'start', 'Feedback is open.');
    } catch (e) {
      if (e.name !== 'VersionError') console.error(e);
    }
  }
}
function presence(id) {
  const clients = io.sockets.adapter.rooms.get(room(id)) || [];
  io.to(room(id)).emit('presence', [
    ...new Set(
      [...clients].map((key) => io.sockets.sockets.get(key)?.data.user.id).filter(Boolean),
    ),
  ]);
}
router.announceBacklog = (id,project) => io?.to(personal(id)).emit('backlogUpdated', String(project));
router.announceCompletion = (id, project) => io?.to(personal(id)).emit('projectFinished', String(project));
router.attach = (server) => {
  io = new Server(server, { cors: { origin: '*' } });
  io.use((s, next) => {
    try {
      s.data.user = jwt.verify(s.handshake.auth.token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('Sign in again.'));
    }
  });
  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(personal(user.id));
    const expiry =
      user.exp &&
      setTimeout(() => socket.disconnect(true), Math.max(0, user.exp * 1000 - Date.now()));
    let current = null,
      version = 0,
      last = 0;
    function leave() {
      version++;
      if (!current) return;
      const old = current;
      current = null;
      socket.leave(room(old));
      presence(old);
    }
    socket.on('leave', leave);
    socket.on('join', async (id) => {
      leave();
      const request = version;
      if (!valid(id)) return;
      try {
        const r = await mutate(id, user, (row) => {
          if (row.phase === 'Completed' || row.attendees.includes(user.id)) return false;
          row.attendees.push(user.id);
        });
        if (request !== version || !socket.connected) return;
        current = id;
        socket.join(room(id));
        presence(id);
        update(r);
      } catch {
        socket.emit('unavailable');
      }
    });
    socket.on('typing', () => {
      if (current && Date.now() - last > 550) {
        socket.to(room(current)).emit('typing', user.id);
        last = Date.now();
      }
    });
    socket.on('disconnect', () => {
      clearTimeout(expiry);
      leave();
    });
  });
  setInterval(() => scheduled().catch(console.error), 3000).unref();
};
router.use(require('../middleware/auth'));
router.get('/', async (req, res) => {
  const rows = await Retro.find(filter(req.user))
    .select('project projectId sprint phase scheduledAt actions people')
    .sort({ createdAt: -1 })
    .lean();
  res.json(rows.map((r) => ({ ...r, id: String(r._id) })));
});
router.use('/:id', (req, res, next) => {
  check(valid(req.params.id), 'Invalid meeting ID.', 400);
  next();
});
router.get('/:id', async (req, res) => {
  const r = await Retro.findOne({ _id: req.params.id, ...filter(req.user) }).lean();
  check(r, 'Meeting unavailable.', 404);
  res.json(view(r, req.user.id));
});
router.post('/:id/open', async (req, res) => {
  check(req.user.role === 'Scrum Master');
  const s = await Sprint.findOne({
    _id: req.params.id,
    organizationId: req.user.orgId,
    phase: 'Completed',
  });
  check(
    s &&
      (await Project.exists({
        _id: s.projectId,
        scrumMasterId: req.user.id,
        organizationId: req.user.orgId,
      })),
  );
  if (!(await Retro.exists({ _id: s._id }))) await router.createFor(s);
  check(
    await Retro.exists({ _id: s._id, ...filter(req.user) }),
    'Only the original meeting participants can open this room.',
    403,
  );
  res.sendStatus(204);
});
router.post('/:id', async (req, res) => {
  const b = { ...req.body, validatedSprint: null };
  const r = await mutate(req.params.id, req.user, async (row) => {
    if (b.action === 'target') {
      check(valid(b.sprint));
      const sprint = await Sprint.findOne({
        _id: b.sprint,
        projectId: row.projectId,
        open: true,
      }).select('name');
      check(sprint, 'Choose an open sprint in this project.', 409);
      b.validatedSprint = { id: sprint.id, name: sprint.name };
    }
    apply(row, req.user.id, b);
  });
  if (
    ['start', 'schedule'].includes(b.action) ||
    (r.phase === 'Completed' && b.action === 'advance')
  ) {
    const text =
      b.action === 'schedule'
        ? 'Retrospective scheduled for ' + r.scheduledAt.toISOString()
        : b.action === 'start'
          ? 'Feedback is open.'
          : 'Retrospective report is available.';
    await alertPeople(r, b.action === 'schedule' ? String(+r.scheduledAt) : b.action, text).catch(
      console.error,
    );
  } else if (!['save', 'delete'].includes(b.action))
    update(r, ['advance', 'status', 'target', 'addAction'].includes(b.action));
  res.json(view(r, req.user.id));
});
router.get('/:id/report', async (req, res) => {
  const r = await Retro.findOne({ _id: req.params.id, ...filter(req.user) }).lean();
  check(r && r.phase === 'Completed', 'Report unavailable.', 404);
  require('../retroReport')(view(r, req.user.id), res);
});
router.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.status ? err.message : 'Unable to update this meeting. Please retry.' });
});
module.exports = router;
