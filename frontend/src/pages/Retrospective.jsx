import { useEffect, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Download, ThumbsUp, Send, CheckCircle, Users } from 'lucide-react';
import AgileBackground from '../components/AgileBackground';
import { useRetro, retroApi } from '../components/RetroHub';
import { primary, secondary, panel, input, date } from '../sprintApi';

const phases = ['Pending', 'Feedback', 'Voting', 'Discussion', 'Actions', 'Completed'];
const categories = ['Went well', 'Went wrong', 'Improve'];
const tones = [
  'bg-emerald-50 border-emerald-200',
  'bg-rose-50 border-rose-200',
  'bg-amber-50 border-amber-200',
];
const next = {
  Feedback: 'Reveal feedback and vote',
  Voting: 'Close voting',
  Discussion: 'Create action items',
  Actions: 'End retrospective',
};
const fields = (e) => Object.fromEntries(new FormData(e.currentTarget));

function Timer({ deadline }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
  return (
    <span className="flex items-center gap-2 font-mono font-bold">
      <Clock size={17} />
      {seconds
        ? Math.floor(seconds / 60) + 'm ' + String(seconds % 60).padStart(2, '0') + 's'
        : 'Time is up'}
    </span>
  );
}

export default function Retrospective() {
  const { id } = useParams();
  const { user, socket, refresh } = useRetro();
  const [r, setRoom] = useState(null);
  const [online, setOnline] = useState([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const serial = useRef(0);
  const master = user.role === 'Scrum Master';
  async function load() {
    const token = ++serial.current;
    try {
      const res = await retroApi.get('/' + id);
      if (token === serial.current) setRoom(res.data);
    } catch (e) {
      if (token === serial.current)
        setError(e.response?.data?.message || 'Could not refresh the meeting.');
    }
  }
  useEffect(() => {
    setRoom(null);
    setError('');
    load();
    if (!socket) return;
    function join() {
      setConnected(true);
      socket.emit('join', id);
      load();
    }
    function offline() {
      setConnected(false);
      setOnline([]);
    }
    function unavailable() {
      setError('Could not join this room. Reload the page.');
    }
    socket.on('connect', join);
    socket.on('disconnect', offline);
    socket.on('presence', setOnline);
    socket.on('refresh', load);
    socket.on('unavailable', unavailable);
    if (socket.connected) join();
    const interval = setInterval(load, 20000);
    return () => {
      serial.current++;
      clearInterval(interval);
      socket.emit('leave');
      socket.off('connect', join);
      socket.off('disconnect', offline);
      socket.off('presence', setOnline);
      socket.off('refresh', load);
      socket.off('unavailable', unavailable);
    };
  }, [id, socket]);
  async function run(action, body = {}) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      const res = await retroApi.post('/' + id, { action, phase: r.phase, ...body });
      setRoom(res.data);
      load();
      if (['start', 'advance', 'schedule', 'status', 'addAction'].includes(action)) refresh();
      return true;
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to save. Check your connection.');
      load();
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function pdf() {
    try {
      const { data } = await retroApi.get('/' + id + '/report', { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(data);
      link.download = 'Retrospective-' + id + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    } catch {
      setError('Unable to download the report.');
    }
  }
  const done = r?.phase === 'Completed',
    pending = r?.phase === 'Pending';
  const person = (key) => r.people.find((p) => p.id === key);
  const submitted = r?.finished.includes(user.id);
  const context = { r, run, user, master, person, socket, submitted };
  return (
    <AgileBackground>
      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-8 text-slate-900 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-1 text-blue-800 font-extrabold mr-auto"
          >
            <ArrowLeft size={18} />
            Dashboard
          </Link>
          {r && (
            <Link className={secondary} to={'/projects/' + r.projectId + '/sprint'}>
              Sprint workspace
            </Link>
          )}
          {done ? (
            <button className={primary + ' flex gap-2 items-center'} onClick={pdf}>
              <Download size={16} />
              Download PDF
            </button>
          ) : (
            <span className="text-xs font-bold">{connected ? '● Connected' : 'Reconnecting…'}</span>
          )}
        </header>
        {error && (
          <button
            role="alert"
            className="sticky top-2 z-30 w-full p-3 bg-rose-50 text-rose-800 rounded-xl"
            onClick={() => setError('')}
          >
            {error} ×
          </button>
        )}
        {!r ? (
          <p>Loading meeting…</p>
        ) : (
          <>
            <section className="rounded-3xl bg-gradient-to-br from-[#0f1f38] via-blue-900 to-blue-700 p-6 text-white shadow-lg">
              <p className="uppercase tracking-widest text-sky-200 text-xs font-bold">
                {r.project} / {r.sprint}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold my-2">
                {done ? 'Retrospective report' : 'Sprint retrospective'}
              </h1>
              <div className="flex flex-wrap gap-2 mt-4">
                {phases.map((p, i) => (
                  <span
                    key={p}
                    className={
                      'px-3 py-1.5 rounded-full text-xs font-bold ' +
                      (p === r.phase ? 'bg-white text-blue-800' : 'bg-white/10 text-blue-100')
                    }
                  >
                    {i < phases.indexOf(r.phase) ? '✓ ' : ''}
                    {p}
                  </span>
                ))}
              </div>
              {pending && (
                <p className="text-sm mt-4">
                  {r.scheduledAt
                    ? 'Scheduled for ' + date(r.scheduledAt)
                    : 'Waiting for the Scrum Master to open feedback.'}
                </p>
              )}
              {done && (
                <p className="text-sm mt-3">
                  {date(r.startedAt)} – {date(r.endedAt)}
                </p>
              )}
              {!pending && !done && (
                <div className="flex items-center gap-3 mt-4 flex-wrap">
                  <Timer deadline={r.deadline} />
                  {master && (
                    <>
                      <button className={secondary} onClick={() => run('extend', { seconds: 60 })}>
                        +1 minute
                      </button>
                      <button
                        disabled={busy}
                        className={secondary + ' ml-auto'}
                        onClick={() =>
                          confirm(next[r.phase] + '? The current phase will close.') &&
                          run('advance')
                        }
                      >
                        {next[r.phase]} →
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
            <details className={panel} open={pending || done}>
              <summary className="cursor-pointer font-extrabold">Sprint summary</summary>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                {Object.entries(r.summary).map(([label, v]) => (
                  <div className="bg-slate-50 rounded-xl p-3" key={label}>
                    <p className="text-xs text-slate-600">{label}</p>
                    <b className="text-lg text-blue-800">{v}</b>
                  </div>
                ))}
              </div>
            </details>
            <section className={panel}>
              <h2 className="flex items-center gap-2 font-extrabold text-sm">
                <Users size={17} />
                {done ? 'Attendance' : 'Participants'} · {done ? r.attendees.length : online.length}
                /{r.people.length} {done ? 'attended' : 'online'}
              </h2>
              <div className="flex flex-wrap mt-3 gap-2">
                {r.people.map((p) => (
                  <span
                    key={p.id}
                    className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50"
                  >
                    <span
                      className={
                        (done ? r.attendees : online).includes(p.id)
                          ? 'text-emerald-600'
                          : 'text-slate-400'
                      }
                    >
                      ●{' '}
                    </span>
                    <b>{p.name}</b> · {p.role}
                    {done && (r.attendees.includes(p.id) ? ' · Present' : ' · Absent')}
                  </span>
                ))}
              </div>
            </section>
            <fieldset className="min-w-0 space-y-4" disabled={busy}>
              {pending && master && <Setup {...context} />}
              {['Feedback', 'Voting', 'Completed'].includes(r.phase) && <Notes {...context} />}
              {r.phase === 'Discussion' && <Discussion {...context} />}
              {(done || r.phase === 'Actions') && <Actions {...context} />}
              {(done || r.phase === 'Actions') && (
                <details className={panel}>
                  <summary className="font-bold cursor-pointer">
                    Discussion history · {r.messages.length} messages
                  </summary>
                  <Messages {...context} />
                </details>
              )}
            </fieldset>
          </>
        )}
      </main>
    </AgileBackground>
  );
}

function Setup({ r, run }) {
  const [times, setTimes] = useState(r.durations);
  const [scheduled, setScheduled] = useState('');
  return (
    <section className={panel + ' space-y-4'}>
      <h2 className="font-extrabold text-lg">Meeting settings</h2>
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={() => setTimes([300, 180, 900, 300])}>
          Standard timing
        </button>
        <button className={secondary} onClick={() => setTimes([30, 20, 60, 30])}>
          Quick test
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {times.map((v, i) => (
          <label key={i} className="text-xs font-bold">
            {phases[i + 1]} (seconds)
            <input
              type="number"
              min="5"
              max="86400"
              className={input + ' w-full mt-1'}
              value={v}
              onChange={(e) =>
                setTimes(times.map((x, j) => (i === j ? Number(e.target.value) : x)))
              }
            />
          </label>
        ))}
      </div>
      <p className="text-sm text-slate-600">
        The timer is a reminder. The Scrum Master decides when to advance.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button className={primary + ' mr-auto'} onClick={() => run('start', { durations: times })}>
          Start now
        </button>
        <input
          className={input}
          type="datetime-local"
          aria-label="Meeting time"
          value={scheduled}
          onChange={(e) => setScheduled(e.target.value)}
        />
        <button
          className={secondary}
          disabled={!scheduled}
          onClick={() =>
            run('schedule', { date: new Date(scheduled).toISOString(), durations: times })
          }
        >
          Schedule meeting
        </button>
      </div>
    </section>
  );
}

function Notes({ r, user, run, submitted }) {
  const collecting = r.phase === 'Feedback',
    voting = r.phase === 'Voting';
  const count = r.notes.filter((n) => n.selected).length;
  const [edit, setEdit] = useState('');
  return (
    <>
      <section className={panel + ' flex items-center justify-between gap-3 flex-wrap'}>
        <div>
          <h2 className="font-extrabold">
            {collecting
              ? 'Private feedback'
              : voting
                ? 'Vote on issues and improvements'
                : 'Anonymous feedback and voting'}
          </h2>
          <p className="text-sm text-slate-600">
            {collecting
              ? 'Only you can see these drafts. Leave out identifying details. Saved notes are revealed together.'
              : voting
                ? 'Choose up to three different notes. Select again to withdraw a vote.'
                : 'Notes are ranked by votes within each category.'}
          </p>
        </div>
        {collecting && (
          <>
            <span className="text-sm">
              {r.finished.length}/{r.people.length} ready
            </span>
            {submitted ? (
              <b className="text-emerald-800">Submitted</b>
            ) : (
              <button
                className={primary}
                onClick={() =>
                  confirm('Finish feedback? You will no longer be able to edit your notes.') &&
                  run('finish')
                }
              >
                I’m done
              </button>
            )}
          </>
        )}
        {voting && <b className="text-blue-700">{3 - count} {count === 2 ? 'vote' : 'votes'} left</b>}
      </section>
      <div className="grid md:grid-cols-3 gap-4">
        {categories.map((category, index) => (
          <section key={category} className={'border rounded-2xl p-4 space-y-3 ' + tones[index]}>
            <h3 className="font-extrabold">
              {['What went well?', 'What went wrong?', 'What can we improve?'][index]}
            </h3>
            {r.notes
              .filter((n) => n.category === category)
              .map((n) => (
                <div key={n.id} className="bg-white shadow-sm rounded-xl p-4 space-y-3">
                  {collecting && edit === n.id ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await run('save', { note: n.id, category, ...fields(e) })) setEdit('');
                      }}
                    >
                      <textarea
                        required
                        maxLength={500}
                        className={input + ' w-full'}
                        name="text"
                        defaultValue={n.text}
                      />
                      <button className={secondary}>Save</button>
                      <button type="button" className={secondary} onClick={() => setEdit('')}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap break-words">{n.text}</p>
                  )}
                  {collecting && !submitted && edit !== n.id && (
                    <div className="flex gap-3">
                      <button className={secondary} onClick={() => setEdit(n.id)}>
                        Edit
                      </button>
                      <button
                        className="text-rose-700 text-xs font-bold"
                        onClick={() => run('delete', { note: n.id })}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                  {!collecting &&
                    index > 0 &&
                    (voting ? (
                      <button
                        aria-pressed={n.selected}
                        className={(n.selected ? primary : secondary) + ' flex items-center gap-2'}
                        disabled={!n.selected && count >= 3}
                        onClick={() => run('vote', { note: n.id })}
                      >
                        <ThumbsUp size={14} />
                        {n.selected ? 'Withdraw' : 'Vote'} · {n.votes}
                      </button>
                    ) : (
                      <b className="text-xs">{n.votes} {n.votes === 1 ? 'vote' : 'votes'}</b>
                    ))}
                </div>
              ))}
            {collecting && !submitted && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (await run('save', { category, ...fields(e) })) form.reset();
                }}
              >
                <textarea
                  name="text"
                  maxLength={500}
                  placeholder="Write an anonymous note"
                  aria-label={category}
                  required
                  className={input + ' w-full'}
                />
                <button className={secondary}>Add note</button>
              </form>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function Messages({ r, person }) {
  return (
    <div className="space-y-3 mt-3">
      {r.messages.map((m, i) => (
        <div key={m.id}>
          {(!i || m.topic !== r.messages[i - 1].topic) && (
            <p className="text-xs text-blue-700 font-bold py-2 break-words">
              {r.notes.find((n) => n.id === m.topic)?.text || 'Open discussion'}
            </p>
          )}
          <div className="p-3 bg-slate-50 rounded-xl">
            <p className="text-xs text-slate-500">
              <b className="text-blue-800">{person(m.sender)?.name}</b> · {person(m.sender)?.role} ·{' '}
              {date(m.at)}
            </p>
            <p className="text-sm whitespace-pre-wrap break-words mt-1">{m.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
function Discussion(props) {
  const { r, master, socket, run, person } = props;
  const [typing, setTyping] = useState('');
  const end = useRef(null);
  const topic = r.notes.find((n) => n.id === r.topic);
  const index = r.notes.indexOf(topic);
  useEffect(() => {
    let handle;
    function show(id) {
      setTyping(id);
      clearTimeout(handle);
      handle = setTimeout(() => setTyping(''), 1800);
    }
    socket?.on('typing', show);
    return () => {
      clearTimeout(handle);
      socket?.off('typing', show);
    };
  }, [socket]);
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [r.messages.length]);
  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className={panel + ' space-y-3'}>
        <h2 className="font-extrabold">Ranked topics</h2>
        {r.notes.map((n) => (
          <button
            key={n.id}
            disabled={!master}
            className={(n.id === r.topic ? primary : secondary) + ' w-full text-left break-words'}
            onClick={() => run('topic', { note: n.id })}
          >
            {n.votes} · {n.text}
          </button>
        ))}
        {master && index >= 0 && r.notes[index + 1] && (
          <button
            className={secondary}
            onClick={() => run('topic', { note: r.notes[index + 1].id })}
          >
            Next topic →
          </button>
        )}
      </aside>
      <section className={panel + ' min-w-0'}>
        <h2 className="text-xs font-bold text-blue-700 uppercase tracking-widest">
          Live discussion
        </h2>
        <h3 className="text-lg font-extrabold mt-1 break-words">
          {topic?.text || 'Open discussion'}
        </h3>
        <div ref={end} className="h-72 overflow-y-auto">
          {!r.messages.length && (
            <p className="mt-4 text-sm">Start the conversation. Messages show your name.</p>
          )}
          <Messages {...props} />
        </div>
        <p className="text-xs h-6 text-slate-600">
          {typing && person(typing)?.name + ' is typing…'}
        </p>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await run('message', { topic: r.topic, ...fields(e) })) {
              form.reset();
              form.elements.text.focus();
            }
          }}
        >
          <input
            className={input + ' flex-1'}
            required
            maxLength={1200}
            placeholder="Write a message"
            name="text"
            onChange={() => socket?.emit('typing')}
          />
          <button className={primary + ' flex gap-2 items-center'}>
            <Send size={15} />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}

function Actions({ r, master, user, run, person }) {
  return (
    <section className={panel + ' space-y-4'}>
      <h2 className="font-extrabold text-lg">Improvement actions</h2>
      {r.phase === 'Actions' && master && (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await run('addAction', fields(e))) form.reset();
          }}
        >
          <input
            className={input}
            name="title"
            required
            maxLength={140}
            placeholder="Improvement title"
          />
          <textarea
            className={input}
            name="description"
            required
            maxLength={600}
            placeholder="What will change?"
          />
          <div className="flex flex-wrap gap-2">
            <select className={input} name="assignedTo" aria-label="Owner" required>
              <option value="">Choose an owner</option>
              {r.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.role}
                </option>
              ))}
            </select>
            <select className={input} name="priority" aria-label="Priority">
              {['High', 'Medium', 'Low'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button className={primary}>Add action</button>
          </div>
          <p className="text-xs text-slate-600">
            Select Include in sprint in the next sprint workspace to link this improvement.
          </p>
        </form>
      )}
      {!r.actions.length && <p className="text-sm">No actions recorded.</p>}
      {r.actions.map((a) => (
        <article className="p-4 rounded-xl bg-blue-50 space-y-2 break-words" key={a.id}>
          <b>
            {a.title} · {a.priority}
          </b>
          <p className="text-sm">{a.description}</p>
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <span className="text-sm">
              {person(a.assignedTo)?.name} · {a.target?.name || 'Next sprint'}
            </span>
            {master || a.assignedTo === user.id ? (
              <select
                className={input}
                aria-label="Action status"
                value={a.status}
                onChange={(e) => run('status', { item: a.id, status: e.target.value })}
              >
                {['Pending', 'In Progress', 'Completed'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              a.status
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
