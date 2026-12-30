const test = require('node:test');
const assert = require('node:assert/strict');
const { apply, view } = require('../retroRules');
function setup() {
  const r = {
    phase: 'Pending',
    people: [
      { id: 'a', role: 'Scrum Master' },
      { id: 'b', role: 'Developer' },
      { id: 'c', role: 'Product Owner' },
    ],
    notes: [],
    finished: [],
    messages: [],
    actions: [],
  };
  const act = (id, action, values = {}) =>
    apply(r, id, { action, phase: r.phase, ...values }, 1000);
  const next = () => act('a', 'advance');
  act('a', 'start', { durations: [30, 20, 60, 30] });
  return { r, act, next };
}
test('Feedback is private until revealed and authors stay hidden', () => {
  const { r, act, next } = setup();
  act('b', 'save', { category: 'Improve', text: 'More tests' });
  const note = r.notes[0].id;
  assert.equal(view(r, 'a').notes.length, 0);
  assert.throws(() => act('a', 'delete', { note }));
  act('b', 'save', { note, category: 'Improve', text: 'Write tests' });
  act('b', 'finish');
  assert.throws(() => act('b', 'delete', { note }));
  next();
  const visible = view(r, 'c').notes[0];
  assert.equal(visible.text, 'Write tests');
  assert.equal(visible.owner, undefined);
  assert.equal(visible.voters, undefined);
});
test('Voting enforces a three-note limit with withdrawal', () => {
  const { r, act, next } = setup();
  for (let i = 0; i < 4; i++) act('a', 'save', { category: 'Went wrong', text: 'Issue ' + i });
  next();
  const vote = (i) => act('c', 'vote', { note: r.notes[i].id });
  vote(0);
  vote(1);
  vote(2);
  assert.throws(() => vote(3));
  vote(1);
  vote(3);
  act('b', 'vote', { note: r.notes[3].id });
  next();
  assert.equal(r.topic, r.notes[3].id);
  assert.throws(() => vote(0));
});
test('Only the facilitator changes timers and phases', () => {
  const { r, act, next } = setup();
  assert.equal(+r.deadline, 31000);
  assert.throws(() => act('b', 'extend', { seconds: 60 }));
  act('a', 'extend', { seconds: 60 });
  assert.equal(+r.deadline, 91000);
  assert.throws(() => act('c', 'advance'));
  next();
  assert.throws(() => act('a', 'advance', { phase: 'Feedback' }));
  assert.throws(() => act('outside', 'vote'));
});
test('Chat persists and action owners update progress after closure', () => {
  const { r, act, next } = setup();
  next();
  next();
  act('b', 'message', { topic: '', text: 'Ready' });
  next();
  assert.throws(() => act('b', 'message', { topic: '', text: 'Closed' }));
  const data = {
    title: 'Improve QA',
    description: 'Review early',
    assignedTo: 'c',
    priority: 'High',
  };
  assert.throws(() => act('b', 'addAction', data));
  act('a', 'addAction', data);
  next();
  const values = { item: r.actions[0].id, status: 'Completed' };
  assert.throws(() => act('b', 'status', values));
  act('c', 'status', values);
  assert.equal(r.actions[0].status, 'Completed');
  assert.equal(r.messages[0].sender, 'b');
});
