const { randomUUID } = require('node:crypto');
const { check, field } = require('./workflow');
const stages = ['Pending', 'Feedback', 'Voting', 'Discussion', 'Actions', 'Completed'];
const categories = ['Went well', 'Went wrong', 'Improve'];
const ranked = (r) =>
  [...r.notes].sort((a, b) => b.voters.length - a.voters.length || a.id.localeCompare(b.id));
function view(r, id) {
  const collecting = r.phase === 'Feedback';
  const notes = ranked(r)
    .filter((n) => !collecting || n.owner === id)
    .map((n) => ({
      id: n.id,
      text: n.text,
      category: n.category,
      votes: n.voters.length,
      selected: r.phase === 'Voting' && n.voters.includes(id),
    }));
  const {
    projectId,
    project,
    sprint,
    summary,
    people,
    phase,
    scheduledAt,
    startedAt,
    endedAt,
    deadline,
    durations,
    attendees,
    finished,
    topic,
    messages,
    actions,
  } = r;
  return {
    id: String(r._id),
    projectId,
    project,
    sprint,
    summary,
    people,
    phase,
    scheduledAt,
    startedAt,
    endedAt,
    deadline,
    durations,
    attendees,
    finished,
    topic,
    messages,
    actions,
    notes,
  };
}
function enter(r, phase, now) {
  r.phase = phase;
  r.deadline =
    phase === 'Completed' ? null : new Date(now + r.durations[stages.indexOf(phase) - 1] * 1000);
  if (phase === 'Feedback') r.startedAt = new Date(now);
  if (phase === 'Discussion') r.topic = ranked(r)[0]?.id || '';
  if (phase === 'Completed') r.endedAt = new Date(now);
}
function apply(r, id, b, now = Date.now()) {
  const person = r.people.find((p) => p.id === id);
  check(person);
  const master = person.role === 'Scrum Master';
  const mod = () => check(master, 'Only the Scrum Master can do this.');
  const during = (...phases) =>
    check(phases.includes(r.phase), 'This phase is closed. Refresh the room.', 409);
  const note = r.notes.find((n) => n.id === b.note);
  const item = r.actions.find((a) => a.id === b.item);
  switch (b.action) {
    case 'start':
    case 'schedule':
      mod();
      during('Pending');
      check(
        Array.isArray(b.durations) &&
          b.durations.length === 4 &&
          b.durations.every((t) => Number.isInteger(t) && t >= 5 && t <= 86400),
        'Choose 5 to 86400 seconds per phase.',
        400,
      );
      r.durations = b.durations;
      if (b.action === 'schedule') {
        const date = new Date(b.date);
        check(date.getTime() > now, 'Choose a future time.', 400);
        r.scheduledAt = date;
      } else enter(r, 'Feedback', now);
      break;
    case 'advance':
      mod();
      during('Feedback', 'Voting', 'Discussion', 'Actions');
      check(b.phase === r.phase, 'The meeting already advanced.', 409);
      enter(r, stages[stages.indexOf(r.phase) + 1], now);
      break;
    case 'extend':
      mod();
      during('Feedback', 'Voting', 'Discussion', 'Actions');
      check(
        b.phase === r.phase && Number.isInteger(b.seconds) && b.seconds >= 5 && b.seconds <= 3600,
        'Invalid extension.',
        400,
      );
      r.deadline = new Date(Math.max(now, +r.deadline) + b.seconds * 1000);
      break;
    case 'finish':
      during('Feedback');
      if (!r.finished.includes(id)) r.finished.push(id);
      break;
    case 'save':
    case 'delete':
      during('Feedback');
      check(!r.finished.includes(id), 'Feedback already submitted.', 409);
      if (b.note || b.action === 'delete') check(note && note.owner === id);
      if (b.action === 'delete') {
        r.notes = r.notes.filter((n) => n.id !== b.note);
        break;
      }
      check(categories.includes(b.category), 'Invalid category.', 400);
      const values = { category: b.category, text: field(b.text, 500) };
      if (note) Object.assign(note, values);
      else r.notes.push({ ...values, id: randomUUID(), owner: id, voters: [] });
      break;
    case 'vote':
      during('Voting');
      check(note && note.category !== categories[0], 'Vote on issues and improvements.', 400);
      if (note.voters.includes(id)) note.voters = note.voters.filter((v) => v !== id);
      else {
        check(
          r.notes.filter((n) => n.voters.includes(id)).length < 3,
          'You have used all three votes.',
          409,
        );
        note.voters.push(id);
      }
      break;
    case 'topic':
      mod();
      during('Discussion');
      check(note);
      r.topic = note.id;
      break;
    case 'message':
      during('Discussion');
      check(b.topic === r.topic, 'The topic changed. Review your message.', 409);
      r.messages.push({
        id: randomUUID(),
        sender: id,
        topic: r.topic,
        text: field(b.text, 1200),
        at: new Date(now),
      });
      break;
    case 'addAction':
      mod();
      during('Actions');
      check(
        r.people.some((p) => p.id === b.assignedTo) &&
          ['High', 'Medium', 'Low'].includes(b.priority),
        'Select an owner and priority.',
        400,
      );
      r.actions.push({
        id: randomUUID(),
        title: field(b.title, 140),
        description: field(b.description, 600),
        priority: b.priority,
        assignedTo: b.assignedTo,
        status: 'Pending',
        target: null,
      });
      break;
    case 'status':
      during('Actions', 'Completed');
      check(item && (master || item.assignedTo === id));
      check(['Pending', 'In Progress', 'Completed'].includes(b.status), 'Invalid status.', 400);
      item.status = b.status;
      break;
    case 'target':
      mod();
      during('Actions', 'Completed');
      check(item && b.validatedSprint);
      item.target = b.validatedSprint;
      break;
    default:
      check(false, 'Unknown action.', 400);
  }
}
module.exports = { apply, view, enter };
