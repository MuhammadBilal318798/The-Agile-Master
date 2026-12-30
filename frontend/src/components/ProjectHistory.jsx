import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Trophy, History, CheckCircle, Flag } from 'lucide-react';
import axios from 'axios';
import { date, panel, primary, secondary } from '../sprintApi';

const api = axios.create({ baseURL: 'http://localhost:5000/api/projects' });
api.interceptors.request.use((c) => {
  c.headers.Authorization = 'Bearer ' + localStorage.getItem('token');
  return c;
});
const Context = createContext(null);

export function ProjectHistoryProvider({ user, socket, children, invitation }) {
  const [rows, setRows] = useState([]);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const token = useRef(0);
  const refresh = useCallback(async () => {
    if (!user) return;
    const id = ++token.current;
    try {
      const { data } = await api.get('/history');
      if (id === token.current) {
        setRows(data);
        setFailure('');
      }
    } catch {
      if (id === token.current) setFailure('Could not load project history.');
    }
  }, [user]);
  useEffect(() => {
    if (!user) return;
    refresh();
    socket?.on('connect', refresh);
    socket?.on('projectFinished', refresh);
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 45000);
    return () => {
      token.current++;
      socket?.off('connect', refresh);
      socket?.off('projectFinished', refresh);
      window.removeEventListener('focus', refresh);
      clearInterval(timer);
    };
  }, [socket, user, refresh]);
  const current = rows.find((p) => p.pending);
  const mine = current?.members.find((m) => m.id === user.id);
  async function dismiss(open) {
    if (busy) return;
    setBusy(true);
    try {
      await api.post('/' + current.id + '/acknowledge');
      token.current++;
      setRows((prev) => prev.map((p) => (p.id === current.id ? { ...p, pending: false } : p)));
      setFailure('');
      if (open) navigate('/dashboard#history-' + current.id);
    } catch {
      setFailure('Could not save your acknowledgement. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Context.Provider value={{ rows, refresh, failure, user }}>
      {children}
      {current ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="finished-title"
            className="w-full max-w-md overflow-hidden rounded-3xl shadow-2xl bg-white text-center"
          >
            <div className="p-7 bg-gradient-to-br from-[#0f1f38] via-blue-900 to-blue-600 text-white">
              <Trophy className="text-amber-300 mx-auto mb-3" size={46} />
              <h2 id="finished-title" className="text-3xl font-extrabold">
                Congratulations!
              </h2>
              <p className="mt-2 break-words">{current.name} is complete.</p>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                Thank you, {mine?.name}. Your contribution as{' '}
                <strong>{mine?.roles.join(' / ')}</strong> is in Project History.
              </p>
              <div className="flex justify-around rounded-xl bg-blue-50 p-3 text-sm font-bold text-blue-900">
                <span>{current.items} backlog items</span>
                <span>{current.sprints} sprints</span>
              </div>
              {failure && <p role="alert">{failure}</p>}
              <div className="flex gap-2 justify-center flex-wrap">
                <button autoFocus className={primary} disabled={busy} onClick={() => dismiss(true)}>
                  View project history
                </button>
                <button className={secondary} disabled={busy} onClick={() => dismiss(false)}>
                  Close
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        invitation
      )}
    </Context.Provider>
  );
}

export function FinishProject({ project, onRefresh }) {
  const { refresh } = useContext(Context);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function finish() {
    if (saving || project.finishBlocked) return;
    if (
      !confirm(
        'Finish ' +
          project.name +
          '? The backlog and team will become read-only. Everyone will receive a notification.',
      )
    )
      return;
    setSaving(true);
    try {
      await api.post('/' + project._id + '/finish');
      await refresh();
      await onRefresh();
    } catch (e) {
      setError(
        e.response?.data?.message || 'Could not finish this project. Refresh and try again.',
      );
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mt-3 space-y-2">
      <button
        className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed rounded-xl text-sm font-bold text-white py-2.5"
        onClick={finish}
        disabled={saving || project.finishBlocked !== ''}
      >
        <Flag size={16} />
        {saving ? 'Finishing…' : 'Finish Project'}
      </button>
      <p className="text-xs text-slate-600">
        {project.doneCount}/{project.backlogCount} done ·{' '}
        {project.finishBlocked || 'Ready to finish'}
      </p>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

function Contribution({ member: m, own }) {
  return (
    <div
      className={
        'p-4 rounded-xl border break-words ' +
        (own ? 'bg-blue-50 border-blue-100' : 'bg-slate-50 border-slate-100')
      }
    >
      <div className="flex gap-2 items-center flex-wrap">
        <strong>
          {m.name}
          {own ? ' (You)' : ''}
        </strong>
        {m.roles.map((r) => (
          <span className="text-xs rounded-full bg-white text-blue-800 py-1 px-2 font-bold" key={r}>
            {r}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-slate-600">{m.activities.join(' · ')}</p>
      {m.tasks && (
        <div className="text-sm mt-2 space-y-1">
          {m.sprints.length > 0 && <p>Sprints · {m.sprints.join(', ')}</p>}
          {m.updates > 0 && <p>Stand-up updates · {m.updates}</p>}
          {m.created.length > 0 && (
            <details>
              <summary className="cursor-pointer font-bold">
                Backlog items created ({m.created.length})
              </summary>
              {m.created.map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            </details>
          )}
          {[
            ['Development tasks', m.tasks],
            ['QA reviews', m.reviews],
          ].map(
            ([title, values]) =>
              values.length > 0 && (
                <details key={title}>
                  <summary className="cursor-pointer font-bold">
                    {title} ({values.length})
                  </summary>
                  {values.map((v, i) => (
                    <p key={i}>
                      {v.title} · {v.status}
                    </p>
                  ))}
                </details>
              ),
          )}
        </div>
      )}
    </div>
  );
}

export function ProjectHistory() {
  const { user, rows, failure, refresh } = useContext(Context);
  const { hash } = useLocation();
  const focus = hash.slice(1);
  useEffect(() => {
    if (!focus.startsWith('history-')) return;
    const el = document.getElementById(focus);
    if (el) {
      el.open = true;
      el.scrollIntoView({ block: 'start' });
    }
  }, [focus, rows.length]);
  return (
    <section className={panel + ' mb-6 space-y-3'} id="project-history">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <History className="text-blue-700" size={21} />
        Project History <span className="text-sm text-blue-700">({rows.length})</span>
      </h2>
      {failure ? (
        <button className={secondary} onClick={refresh}>
          {failure} Retry
        </button>
      ) : (
        !rows.length && (
          <p className="text-sm text-slate-500">
            Completed projects and your contributions will appear here.
          </p>
        )
      )}
      {rows.map((p) => (
        <details
          className="border border-slate-200 rounded-2xl p-4 scroll-mt-20"
          key={p.id}
          id={'history-' + p.id}
        >
          <summary className="cursor-pointer font-bold break-words">
            <span className="text-blue-700">{p.key}</span> · {p.name}
            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs ml-3">
              <CheckCircle size={14} />
              Completed
            </span>
            <span className="block text-xs font-medium text-slate-500 mt-1">
              {date(p.finishedAt)} · {p.members.find((m) => m.id === user.id)?.roles.join(' / ')}
            </span>
          </summary>
          <div className="mt-4 space-y-3">
            <p className="text-sm font-semibold">
              {p.items} backlog items done · {p.sprints} sprints · {p.tasks} approved tasks
            </p>
            {p.currentMember && (
              <div className="flex flex-wrap gap-2">
                <Link className={secondary} to={'/projects/' + p.id + '/backlog'}>
                  View backlog
                </Link>
                <Link className={secondary} to={'/projects/' + p.id + '/sprint'}>
                  Sprint history
                </Link>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {[...p.members]
                .sort((a, b) => Number(b.id === user.id) - Number(a.id === user.id))
                .map((m) => (
                  <Contribution key={m.id} member={m} own={m.id === user.id} />
                ))}
            </div>
          </div>
        </details>
      ))}
    </section>
  );
}
