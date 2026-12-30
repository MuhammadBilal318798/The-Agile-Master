const test = require('node:test');
const assert = require('node:assert/strict');
const { change, visible, round } = require('../workflow');
const master = { id: 'sm', role: 'Scrum Master' };
const qa = 'QA / Software Tester';
const member = (id) => ({ id, role: 'Developer' });
function plan() {
  const s = {
    phase: 'Planning',
    members: [
      { id: 'a', skills: ['Frontend Developer'] },
      { id: 'b', skills: [qa, 'Backend Developer'] },
      { id: 'c', skills: [qa] },
    ],
    tasks: [],
    stories: [{ id: 'story' }],
    answers: [],
    weeks: 2,
  };
  const act = (action, who = master, extra = {}) =>
    change(s, { action, task: s.tasks[0]?.id, ...extra }, who, 1000);
  const add = (assignedTo) =>
    act('addTask', master, { title: 'Write tests', story: 'story', assignedTo });
  return { s, act, add };
}
test('Only the Scrum Master starts a fully assigned plan', () => {
  const { act, add } = plan();
  assert.throws(() => act('start'));
  add();
  assert.throws(() => act('start'));
  assert.throws(() => act('claim', member('c')));
  act('claim', member('a'));
  assert.throws(() => act('claim', member('b')));
  assert.throws(() => act('start', member('a')));
  assert.throws(() => act('start', { role: 'Product Owner' }));
  act('start');
  assert.throws(() => act('start'));
});
test('Dual-role developers need a different tester', () => {
  const { s, act, add } = plan();
  add('b');
  const other = s.members.pop();
  assert.throws(() => act('start'));
  s.members.push(other);
  act('start');
  act('begin', member('b'));
  act('test', member('b'));
  assert.equal(s.tasks[0].tester, 'c');
  assert.throws(() => act('approve', member('b')));
});
test('Six pending reviews are balanced across two testers', () => {
  const { s, act, add } = plan();
  for (let i = 0; i < 6; i++) add('a');
  act('start');
  for (const task of s.tasks) {
    act('begin', member('a'), { task: task.id });
    act('test', member('a'), { task: task.id });
  }
  assert.equal(s.tasks.filter((t) => t.tester === 'b').length, 3);
  assert.equal(visible(s, member('c')).tasks.length, 3);
});
test('Rejection needs a reason and returns to the same author', () => {
  const { s, act, add } = plan();
  add('a');
  act('start');
  assert.throws(() => act('test', member('a')));
  act('begin', member('a'));
  act('test', member('a'));
  const t = s.tasks[0];
  assert.throws(() => act('reject', member(t.tester), { note: ' ' }));
  act('reject', member(t.tester), { note: 'Missing validation' });
  assert.equal(t.status, 'To Do');
  assert.equal(t.assignedTo, 'a');
  act('begin', member('a'));
  act('test', member('a'));
  act('approve', member(t.tester));
  assert.equal(t.status, 'Done');
  assert.equal(t.reviews[0].note, 'Missing validation');
  act('close');
  assert.throws(() => act('begin', member('a')));
});
test('Stand-ups open on the exact eight-hour boundary with one answer per member', () => {
  const { s, act, add } = plan();
  add('a');
  act('start');
  s.interval = 28800000;
  const now = 1000 + s.interval;
  assert.equal(round(s, now - 1), 0);
  assert.equal(round(s, now), 1);
  const b = { action: 'answer', round: 1, yesterday: 'Tests', today: 'Review', blockers: 'None' };
  assert.throws(() => change(s, b, master, now));
  change(s, b, member('a'), now);
  assert.throws(() => change(s, b, member('a'), now));
  assert.equal(visible(s, member('b')).answers.length, 0);
  assert.equal(round(s, now + s.interval), 2);
  assert.throws(() => change(s, b, member('b'), now + s.interval));
});
