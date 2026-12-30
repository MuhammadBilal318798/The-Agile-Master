import { RetroLinks } from '../components/RetroHub';
import { Component, useState, useEffect, useCallback, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AgileBackground from '../components/AgileBackground';
import BrandLogo from '../components/BrandLogo';
import Board from '../components/Board';
import DailyScrum from '../components/DailyScrum';
import { api, panel, primary, secondary, input, dev, qa, date } from '../sprintApi';

function list(value) {
  return Array.isArray(value) ? value.filter((entry) => entry != null) : [];
}

function normalizeSprintData(data) {
  return {
    ...data,
    items: list(data.items),
    history: list(data.history).map((sprint) => ({
      ...sprint,
      members: list(sprint.members).map((member) => ({
        ...member,
        skills: list(member.skills).filter((skill) => typeof skill === 'string'),
      })),
      stories: list(sprint.stories).map((story) => ({ ...story, criteria: list(story.criteria) })),
      tasks: list(sprint.tasks).map((task) => ({ ...task, reviews: list(task.reviews) })),
      answers: list(sprint.answers),
    })),
  };
}

export default class Sprint extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error('Sprint page error', error);
  }
  render() {
    if (!this.state.error) return <SprintWorkspace {...this.props} />;
    return (
      <main role="alert" className={panel + ' max-w-xl mx-auto mt-12 space-y-4'}>
        <h1 className="text-xl font-bold">Unable to display this sprint</h1>
        <p>Refresh the sprint before creating another one.</p>
        <p className="text-sm break-words">{this.state.error.message}</p>
        <button className={primary} onClick={() => window.location.reload()}>
          Refresh sprint
        </button>
        <Link className={secondary} to="/dashboard">
          Return to dashboard
        </Link>
      </main>
    );
  }
}

function SprintWorkspace({ user }) {
  const { projectId } = useParams();
  const [params] = useSearchParams();
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState('');
  const [tab, setTab] = useState(params.get('tab') || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const master = user.role === 'Scrum Master';
  const personal = user.role === 'Developer';
  const load = useCallback(async () => {
    const request = ++revision.current;
    try {
      const r = await api.get('/' + projectId);
      if (request === revision.current) setData(normalizeSprintData(r.data));
    } catch (err) {
      if (request === revision.current)
        setError(err.response?.data?.message || 'Could not refresh the sprint.');
    }
  }, [projectId]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 7000);
    return () => clearInterval(timer);
  }, [load]);
  const open = data?.history.find((h) => h.open);
  const s = data?.history.find((h) => h._id === selected) || open || (data?.finishedAt ? data.history[0] : null);
  const me = s?.members.find((m) => m.id === user.id);
  const planning = s?.phase === 'Planning';
  const tabs = planning
    ? ['Backlog']
    : [
        ...(personal
          ? [...(dev(me) ? ['Development'] : []), ...(qa(me) ? ['Testing'] : [])]
          : ['Team board']),
        'Backlog',
        'Scrum',
      ];
  const current = tabs.includes(tab) ? tab : tabs[0];
  async function run(action, fields = {}) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await api.post('/' + projectId, { action, sprint: s?._id, ...fields });
      if (['create', 'close', 'start', 'cancel'].includes(action)) {
        setSelected(action === 'close' ? s._id : '');
        setTab('');
      }
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update the sprint.');
      return false;
    } finally {
      await load();
      setBusy(false);
    }
  }
  const due =
    s?.phase === 'Active' && personal && s.round > 0 && !s.answers.some((a) => a.round === s.round);
  return (
    <AgileBackground>
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 text-slate-900">
        <header className="flex flex-wrap gap-3 items-center mb-6">
          <BrandLogo variant="mark" className="w-11 h-11" />
          <Link className="font-extrabold text-blue-800 mr-auto" to="/dashboard">
            ← Dashboard
          </Link>
          <Link className={secondary} to={'/projects/' + projectId + '/backlog'}>
            Product Backlog
          </Link>
          <select
            className={input}
            aria-label="Sprint history"
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setTab('');
              setError('');
            }}
          >
            <option value="">{data?.finishedAt ? 'Latest sprint' : 'Current sprint'}</option>
            {data?.history
              .filter((h) => !h.open)
              .map((h) => (
                <option key={h._id} value={h._id}>
                  {h.name} · {date(h.closedAt)}
                </option>
              ))}
          </select>
        </header>
        {error && (
          <button
            role="alert"
            onClick={() => setError('')}
            className="sticky top-2 z-30 bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 w-full mb-3"
          >
            {error} ×
          </button>
        )}
        {!data ? (
          <p>Loading sprint…</p>
        ) : (
          <>
            <section className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-[#0f1f38] via-blue-900 to-blue-700 text-white mb-5 shadow-lg">
              <p className="uppercase text-xs font-bold tracking-widest text-sky-200">
                {data.key} · {data.name} / {s?.phase || (data.finishedAt ? 'Completed' : 'Sprint planning')}
              </p>
              <h1 className="text-3xl font-extrabold mt-3 break-words">
                {s?.name || 'No open sprint'}
              </h1>
              {s && (
                <>
                  <p className="mt-2 text-blue-100 break-words">{s.goal}</p>
                  <p className="text-xs mt-4 font-semibold">
                    {s.weeks} week(s) ·{' '}
                    {s.startedAt
                      ? date(s.startedAt) + ' → ' + date(s.endsAt)
                      : 'The sprint begins when the Scrum Master starts it.'}
                    {s.closedAt && ' · Closed ' + date(s.closedAt)}
                  </p>
                </>
              )}
              {master && s?.phase === 'Active' && (
                <button
                  className={secondary + ' mt-4'}
                  disabled={busy}
                  onClick={() =>
                    confirm(
                      'Complete this sprint? Unfinished stories will return to the product backlog.',
                    ) && run('close')
                  }
                >
                  Complete sprint
                </button>
              )}
            </section>
            <RetroLinks projectId={projectId} sprint={s} />
            {!s ? (
              data.finishedAt ? (<p className={panel}>Project completed. No sprint records are available.</p>) : master ? (
                <form
                  className={panel + ' grid gap-4 max-w-2xl'}
                  onSubmit={(e) => {
                    e.preventDefault();
                    run('create', Object.fromEntries(new FormData(e.currentTarget)));
                  }}
                >
                  <h2 className="text-xl font-extrabold">Plan a sprint</h2>
                  <input
                    className={input}
                    name="name"
                    required
                    maxLength={80}
                    aria-label="Sprint name"
                    placeholder="Sprint name"
                  />
                  <textarea
                    className={input}
                    name="goal"
                    required
                    maxLength={400}
                    aria-label="Sprint goal"
                    placeholder="What should this sprint achieve?"
                  />
                  <p className="text-sm">Duration from project settings · {data.weeks} week(s)</p>
                  <button className={primary} disabled={busy}>
                    Create sprint
                  </button>
                </form>
              ) : (
                <p className={panel}>
                  Select a previous sprint above or wait for the Scrum Master to begin planning.
                </p>
              )
            ) : (
              <div key={s._id}>
                {due && current !== 'Scrum' && (
                  <button
                    onClick={() => setTab('Scrum')}
                    className="block rounded-xl bg-amber-50 text-amber-900 font-bold p-3 mb-4 text-sm"
                  >
                    Daily Scrum #{s.round} is open · Submit your update →
                  </button>
                )}
                {s.phase === 'Active' && Date.now() > Date.parse(s.endsAt) && (
                  <p className="rounded-xl bg-amber-50 text-amber-900 p-3 mb-4">
                    The planned end date has passed. The Scrum Master can complete this sprint.
                  </p>
                )}
                <nav className="flex flex-wrap gap-2 mb-4">
                  {tabs.map((t) => (
                    <button
                      className={current === t ? primary : secondary}
                      key={t}
                      onClick={() => setTab(t)}
                    >
                      {t}
                      {t === 'Scrum' && due ? ' • Due' : ''}
                    </button>
                  ))}
                </nav>
                <fieldset disabled={busy} className="min-w-0">
                  {current === 'Backlog' ? (
                    <Planning {...{ s, run, me, master, planning, data }} />
                  ) : current === 'Scrum' ? (
                    <DailyScrum {...{ s, run, user }} />
                  ) : (
                    <Board key={current} {...{ s, run, user }} testing={current === 'Testing'} />
                  )}
                </fieldset>
              </div>
            )}
          </>
        )}
      </main>
    </AgileBackground>
  );
}

function Planning({ s, run, me, master, planning, data }) {
  const edit = master && planning;
  const ready =
    s.stories.length > 0 &&
    s.stories.every((i) => s.tasks.some((t) => t.story === i.id)) &&
    s.tasks.every((t) => t.assignedTo);
  const options = (
    <>
      <option value="">Unassigned</option>
      {s.members.filter(dev).map((m) => (
        <option value={m.id} key={m.id}>
          {m.name} · {m.skills.join(', ')}
        </option>
      ))}
    </>
  );
  return (
    <div className={edit ? 'grid lg:grid-cols-[320px_1fr] gap-5 items-start' : 'grid gap-4'}>
      {edit && (
        <aside className={panel + ' space-y-4'}>
          <h2 className="font-extrabold">Product Backlog</h2>
          <p className="text-xs text-slate-500">Ready and backlog items, highest priority first</p>
          {data.items
            .filter((i) => !s.stories.some((x) => x.id === i.id))
            .map((i) => (
              <button
                key={i.id}
                className="text-left block p-3 rounded-xl border border-slate-200 w-full hover:bg-sky-50"
                onClick={() => run('addStory', { story: i.id })}
              >
                <span className="flex justify-between text-xs font-bold text-blue-700">
                  {i.key} · {i.priority}
                  <span>+ Add</span>
                </span>
                <span className="text-sm font-semibold break-words">{i.title}</span>
              </button>
            ))}
          <h3 className="font-extrabold">Team skills</h3>
          {s.members.map((m) => (
            <div key={m.id} className="text-sm font-bold">
              {m.name}
              <div className="flex flex-wrap gap-1 mt-1">
                {!m.skills.length && (
                  <span className="text-xs text-slate-500">No skills listed</span>
                )}
                {m.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-indigo-50 px-2 py-1 text-xs text-indigo-800"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </aside>
      )}
      <section className="space-y-4 min-w-0">
        <div className={panel + ' flex flex-wrap items-center gap-3'}>
          <h2 className="font-extrabold mr-auto">
            Sprint Backlog · {s.stories.length} items · {s.tasks.length} tasks
          </h2>
          {edit && (
            <>
              <button
                className={secondary}
                onClick={() => confirm('Discard this plan and all draft tasks?') && run('cancel')}
              >
                Cancel plan
              </button>
              <button disabled={!ready} className={primary} onClick={() => run('start')}>
                Start sprint
              </button>
              {!ready && (
                <p className="text-xs w-full text-slate-500">
                  Add at least one task per story and assign all tasks to start.
                </p>
              )}
            </>
          )}
        </div>
        {s.stories.map((i) => (
          <article key={i.id} className={panel + ' space-y-3'}>
            <div className="flex flex-wrap gap-2 items-center text-xs font-bold text-blue-700">
              {i.key} · {i.priority} · {i.points ?? '—'} points
              {edit && (
                <button
                  className="ml-auto text-rose-700"
                  onClick={() =>
                    confirm('Remove this item and its draft tasks?') &&
                    run('removeStory', { story: i.id })
                  }
                >
                  Remove
                </button>
              )}
            </div>
            <h3 className="font-extrabold break-words">{i.title}</h3>
            {(i.description || i.criteria?.length > 0) && (
              <details className="text-sm text-slate-600">
                <summary>Details and acceptance criteria</summary>
                <p>{i.description}</p>
                {i.criteria.map((c) => (
                  <p key={c}>• {c}</p>
                ))}
              </details>
            )}
            {s.tasks
              .filter((t) => t.story === i.id)
              .map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-2 flex-wrap rounded-xl bg-slate-50 p-3 text-sm"
                >
                  <strong className="mr-auto break-words min-w-0">{t.title}</strong>
                  {edit ? (
                    <>
                      <select
                        aria-label={'Assign ' + t.title}
                        className={input + ' sm:max-w-60'}
                        value={t.assignedTo || ''}
                        onChange={(e) => run('assign', { task: t.id, assignedTo: e.target.value })}
                      >
                        {options}
                      </select>
                      <button
                        className="text-rose-700"
                        onClick={() => run('removeTask', { task: t.id })}
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <>
                      {s.members.find((m) => m.id === t.assignedTo)?.name || 'Unassigned'} ·{' '}
                      {t.status}
                      {planning && !t.assignedTo && dev(me) && (
                        <button className={secondary} onClick={() => run('claim', { task: t.id })}>
                          Assign to me
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            {edit && (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  if (await run('addTask', { story: i.id, ...Object.fromEntries(new FormData(f)) }))
                    f.reset();
                }}
              >
                <input
                  required
                  maxLength={200}
                  className={input + ' grow'}
                  name="title"
                  placeholder="Task title"
                />
                <select
                  className={input + ' sm:max-w-60'}
                  name="assignedTo"
                  aria-label="Task developer"
                >
                  {options}
                </select>
                <button className={primary}>Add task</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
