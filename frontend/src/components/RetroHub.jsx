import { ProjectHistoryProvider } from './ProjectHistory';
import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import axios from 'axios';
import { CalendarDays, MessagesSquare } from 'lucide-react';
import { date, input, primary, secondary, panel } from '../sprintApi';
const base = 'http://localhost:5000';
export const retroApi = axios.create({ baseURL: base + '/api/retrospectives' });
retroApi.interceptors.request.use((c) => {
  c.headers.Authorization = 'Bearer ' + localStorage.getItem('token');
  return c;
});
const Context = createContext({ rows: [] });
export const useRetro = () => useContext(Context);
const url = (r) => '/retrospectives/' + r.id;
export function RetroHub({ user, children }) {
  const [rows, setRows] = useState([]);
  const [socket, setSocket] = useState(null);
  const [dismissed, setDismissed] = useState([]);
  const [error, setError] = useState('');
  const location = useLocation();
  const sequence = useRef(0);
  async function refresh() {
    const n = ++sequence.current;
    try {
      const response = await retroApi.get('/');
      if (sequence.current === n) {
        setRows(response.data);
        setError('');
      }
    } catch {
      if (sequence.current === n) setError('Retrospectives are temporarily unavailable.');
    }
  }
  useEffect(() => {
    if (!user) return;
    const channel = io(base, { auth: { token: localStorage.getItem('token') } });
    setSocket(channel);
    channel.on('connect', refresh);
    channel.on('inbox', refresh);
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      sequence.current++;
      clearInterval(timer);
      channel.disconnect();
    };
  }, [user?.id]);
  const inRoom = location.pathname.startsWith('/retrospectives/');
  const key = (r) => r.id + '-' + (r.phase === 'Pending' ? r.scheduledAt || 'pending' : 'live');
  const invite = rows.find((r) => r.phase !== 'Completed' && !dismissed.includes(key(r)));
  const dismiss = () => setDismissed((prev) => [...prev, key(invite)]);
  useEffect(() => {
    const current = rows.find((r) => url(r) === location.pathname);
    if (current && !dismissed.includes(key(current)))
      setDismissed((prev) => [...prev, key(current)]);
  }, [rows, location.pathname]);
  return (
    <Context.Provider value={{ rows, socket, refresh, error, user }}>
      <ProjectHistoryProvider
        user={user}
        socket={socket}
        invitation={
          user &&
          invite &&
          !inRoom &&
          !location.hash.startsWith('#history-') && (
            <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-5 z-[90]">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Retrospective invitation"
                className={panel + ' w-full max-w-md space-y-4 shadow-xl'}
              >
                <MessagesSquare className="text-blue-700" size={30} />
                <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
                  {invite.project}
                </p>
                <h2 className="font-extrabold text-xl break-words">
                  {invite.sprint} · Sprint completed
                </h2>
                <p className="text-sm text-slate-600">
                  {invite.phase === 'Pending'
                    ? invite.scheduledAt
                      ? 'Scheduled for ' + date(invite.scheduledAt)
                      : 'The retrospective room is ready. Join to review this sprint.'
                    : 'The retrospective is in progress. Join the team for ' +
                      invite.phase.toLowerCase() +
                      '.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link className={primary} onClick={dismiss} to={url(invite)}>
                    Join retrospective
                  </Link>
                  <button className={secondary} onClick={dismiss}>
                    Join later
                  </button>
                </div>
              </div>
            </div>
          )
        }
      >
        {children}
      </ProjectHistoryProvider>
    </Context.Provider>
  );
}

export function RetroLinks({ projectId, sprint }) {
  const { rows, refresh, error, user } = useRetro();
  const [problem, setProblem] = useState('');
  const list = rows.filter((r) => !projectId || r.projectId === projectId);
  const selected = list.find((r) => r.id === sprint?._id);
  async function prepare() {
    try {
      await retroApi.post('/' + sprint._id + '/open');
      await refresh();
    } catch (e) {
      setProblem(e.response?.data?.message || 'Could not open the meeting.');
    }
  }
  if (sprint?.phase === 'Completed' && !selected && user.role === 'Scrum Master')
    return (
      <div className="mb-4">
        <button className={secondary} onClick={prepare}>
          Prepare retrospective
        </button>
        {problem && <p role="alert">{problem}</p>}
      </div>
    );
  if (sprint?.phase === 'Completed')
    return selected ? (
      <Link className={primary + ' inline-block mb-4'} to={url(selected)}>
        {selected.phase === 'Completed' ? 'View retrospective report' : 'Open retrospective'}
      </Link>
    ) : null;
  const actions = list
    .flatMap((r) => r.actions.map((a) => ({ ...a, meeting: r })))
    .filter((a) => !sprint || a.target?.id === sprint._id || a.status !== 'Completed');
  if (!list.length) return error ? <p className="mb-4 text-sm">{error}</p> : null;
  if (projectId && !actions.length) return null;
  async function update(a, action, fields) {
    try {
      setProblem('');
      await retroApi.post('/' + a.meeting.id, { action, item: a.id, ...fields });
      await refresh();
    } catch (e) {
      setProblem(e.response?.data?.message || 'Could not save this change.');
    }
  }
  return (
    <section className={panel + ' mb-5 space-y-3'}>
      <h2 className="flex items-center gap-2 font-extrabold">
        <CalendarDays size={18} className="text-blue-700" />
        {projectId ? 'Sprint improvements' : 'Retrospectives'}
      </h2>
      {!projectId && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {list.map((r) => (
            <Link key={r.id} to={url(r)} className={secondary + ' min-w-44'}>
              {r.project} · {r.sprint}
              <span className="block mt-1 text-slate-600">
                {r.phase === 'Completed'
                  ? 'View report'
                  : r.phase === 'Pending' && r.scheduledAt
                    ? date(r.scheduledAt)
                    : r.phase + ' →'}
              </span>
            </Link>
          ))}
        </div>
      )}
      {problem && (
        <p role="alert" className="text-rose-700">
          {problem}
        </p>
      )}
      {actions
        .filter((a) => projectId || (a.assignedTo === user.id && a.status !== 'Completed'))
        .map((a) => (
          <div
            className="flex flex-wrap gap-2 items-center text-sm border-t border-slate-100 pt-3"
            key={a.id}
          >
            <Link to={url(a.meeting)} className="mr-auto font-bold text-blue-800">
              {a.title} · {a.priority}
              <span className="block text-xs text-slate-500">
                {a.meeting.project} · {a.meeting.people.find((p) => p.id === a.assignedTo)?.name} ·{' '}
                {a.target?.name || 'Next sprint'}
              </span>
            </Link>
            {projectId &&
              sprint?.open &&
              user.role === 'Scrum Master' &&
              a.target?.id !== sprint._id && (
                <button
                  className={secondary}
                  onClick={() => update(a, 'target', { sprint: sprint._id })}
                >
                  Include in sprint
                </button>
              )}
            {a.assignedTo === user.id || user.role === 'Scrum Master' ? (
              <select
                className={input}
                aria-label={'Status of ' + a.title}
                value={a.status}
                onChange={(e) => update(a, 'status', { status: e.target.value })}
              >
                {['Pending', 'In Progress', 'Completed'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              a.status
            )}
          </div>
        ))}
    </section>
  );
}
