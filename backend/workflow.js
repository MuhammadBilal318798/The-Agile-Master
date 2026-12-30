const { randomUUID } = require('node:crypto');
const QA = 'QA / Software Tester';
function skills(member) {
  return Array.isArray(member?.skills)
    ? member.skills.filter((skill) => typeof skill === 'string')
    : [];
}
const tester = (member) => skills(member).includes(QA);
const developer = (member) => !tester(member) || skills(member).some((skill) => skill !== QA);
function check(ok, message = 'Action not permitted.', status = 403) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function field(value, max = 200) {
  check(
    typeof value === 'string' && value.trim() && value.trim().length <= max,
    'Enter a value between 1 and ' + max + ' characters.',
    400,
  );
  return value.trim();
}
function round(s, now = Date.now()) {
  if (!s.startedAt) return 0;
  return Math.max(0, Math.floor((Number(s.closedAt || now) - Number(s.startedAt)) / s.interval));
}
function selectTester(s, author) {
  const pool = s.members.filter((m) => tester(m) && m.id !== author);
  check(
    pool.length,
    'A different tester is required for each developer. Review the team or assignment.',
    409,
  );
  const load = (id) =>
    s.tasks.filter((t) => t.status === 'Under Testing' && t.tester === id).length;
  const last = (id) =>
    Math.max(
      0,
      ...s.tasks.flatMap((t) => t.reviews.filter((r) => r.id === id).map((r) => r.sequence)),
    );
  return pool.sort((a, b) => load(a.id) - load(b.id) || last(a.id) - last(b.id))[0].id;
}
function change(s, b, user, now = Date.now()) {
  const { id, role } = user;
  const master = role === 'Scrum Master';
  const self = s.members.find((m) => m.id === id);
  const task = s.tasks.find((t) => t.id === b.task);
  const plan = s.phase === 'Planning';
  const active = s.phase === 'Active';
  const assign = (value) => {
    if (!value) return null;
    check(
      s.members.some((m) => m.id === value && developer(m)),
      'Select a project developer.',
      400,
    );
    return value;
  };
  switch (b.action) {
    case 'addStory':
      check(plan && master);
      check(
        b.source && !s.stories.some((i) => i.id === b.source.id),
        'Select an available story.',
        409,
      );
      s.stories.push(b.source);
      break;
    case 'removeStory':
      check(plan && master);
      s.stories = s.stories.filter((i) => i.id !== b.story);
      s.tasks = s.tasks.filter((t) => t.story !== b.story);
      break;
    case 'addTask':
      check(plan && master && s.stories.some((i) => i.id === b.story));
      s.tasks.push({
        id: randomUUID(),
        story: b.story,
        title: field(b.title),
        assignedTo: assign(b.assignedTo),
        status: 'To Do',
        reviews: [],
      });
      break;
    case 'removeTask':
      check(plan && master && task);
      s.tasks = s.tasks.filter((t) => t !== task);
      break;
    case 'assign':
      check(plan && master && task);
      task.assignedTo = assign(b.assignedTo);
      break;
    case 'claim':
      check(plan && self && task && !task.assignedTo);
      task.assignedTo = assign(id);
      break;
    case 'start': {
      check(plan && master);
      check(
        s.stories.length &&
          s.stories.every((i) => s.tasks.some((t) => t.story === i.id)) &&
          s.tasks.every((t) => t.assignedTo),
        'Add at least one task per story and assign every task.',
        409,
      );
      for (const author of new Set(s.tasks.map((t) => t.assignedTo))) selectTester(s, author);
      const minutes = Number(process.env.STANDUP_INTERVAL_MINUTES || 480);
      check(
        Number.isInteger(minutes) && minutes >= 1 && minutes <= 10080,
        'Invalid stand-up interval.',
        500,
      );
      s.interval = minutes * 60000;
      s.startedAt = new Date(now);
      s.endsAt = new Date(now + s.weeks * 604800000);
      s.phase = 'Active';
      break;
    }
    case 'begin':
      check(active && task?.assignedTo === id && task.status === 'To Do');
      task.status = 'In Progress';
      break;
    case 'test':
      check(active && task?.assignedTo === id && task.status === 'In Progress');
      task.tester = selectTester(s, id);
      task.reviews.push({
        id: task.tester,
        sequence: 1 + s.tasks.reduce((n, t) => n + t.reviews.length, 0),
        result: 'Pending',
      });
      task.status = 'Under Testing';
      break;
    case 'approve':
    case 'reject': {
      check(
        active && task?.tester === id && task.status === 'Under Testing' && id !== task.assignedTo,
      );
      const review = task.reviews.at(-1);
      if (b.action === 'reject') {
        review.note = field(b.note, 1000);
        review.result = 'Rejected';
        task.status = 'To Do';
      } else {
        review.result = 'Approved';
        task.status = 'Done';
      }
      review.at = new Date(now);
      break;
    }
    case 'answer':
      check(active && self);
      check(
        b.round > 0 &&
          b.round === round(s, now) &&
          !s.answers.some((a) => a.id === id && a.round === b.round),
        'This session is closed or already submitted.',
        409,
      );
      s.answers.push({
        id,
        round: b.round,
        at: new Date(now),
        yesterday: field(b.yesterday, 1000),
        today: field(b.today, 1000),
        blockers: field(b.blockers, 1000),
      });
      break;
    case 'close':
      check(master && active);
      s.closedAt = new Date(now);
      s.phase = 'Closing';
      break;
    default:
      check(false, 'Unknown action.', 400);
  }
}
function visible(s, user) {
  const result = { ...s, round: round(s) };
  if (user.role === 'Developer') {
    result.answers = s.answers.filter((a) => a.id === user.id);
    if (s.phase !== 'Planning') {
      result.tasks = s.tasks
        .filter((t) => t.assignedTo === user.id || t.reviews.some((r) => r.id === user.id))
        .map((t) =>
          t.assignedTo === user.id
            ? t
            : {
                ...t,
                reviews: t.reviews.filter((r) => r.id === user.id),
                status: t.tester === user.id ? t.status : 'Rejected',
              },
        );
      result.stories = s.stories.filter((i) => result.tasks.some((t) => t.story === i.id));
    }
  }
  return result;
}
module.exports = { change, round, field, check, visible };
