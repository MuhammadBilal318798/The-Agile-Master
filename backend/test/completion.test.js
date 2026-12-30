const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reason, contributions } = require('../projectCompletion');
test('A project must have a nonempty completed backlog and no open sprint', () => {
  assert.ok(reason(0, 0, false));
  assert.ok(reason(5, 4, false));
  assert.ok(reason(1, 1, true));
  assert.equal(reason(4, 4, false), '');
});
test('History separates development and testing and retains earlier contributors', () => {
  const users = [
    { _id: 'po', role: 'Product Owner' },
    { _id: 'sm', role: 'Scrum Master' },
    { _id: 'dev', role: 'Developer' },
    { _id: 'qa', role: 'Developer', skills: ['QA / Software Tester'] },
  ];
  const sprint = {
    _id: '1',
    name: 'Checkout',
    facilitatorId: 'sm',
    members: [{ id: 'dev' }, { id: 'qa' }],
    answers: [{ id: 'dev', blockers: 'Private text' }],
    tasks: [
      {
        assignedTo: 'dev',
        title: 'Add a cart',
        status: 'Done',
        reviews: [
          { id: 'qa', result: 'Rejected', note: 'Private reason' },
          { id: 'qa', result: 'Approved' },
        ],
      },
    ],
  };
  const rows = contributions(
    { productOwnerId: 'po' },
    users,
    [{ createdBy: 'po', title: 'Cart', storyKey: 'SP-1' }],
    [sprint],
    [],
  );
  assert.ok(rows[0].finishedBy);
  assert.equal(rows[0].created.length, 1);
  assert.deepEqual(rows[1].sprints, ['Checkout']);
  assert.equal(rows[2].updates, 1);
  assert.equal(rows[2].tasks.length, 1);
  assert.deepEqual(rows[3].roles, ['QA Tester']);
  assert.deepEqual(
    rows[3].reviews.map((r) => r.status),
    ['Rejected', 'Approved'],
  );
  assert.equal(JSON.stringify(rows).includes('Private'), false);
});
