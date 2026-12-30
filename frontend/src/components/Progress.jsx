import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie } from 'recharts';
import { api, panel, input } from '../sprintApi';

function metrics(p, id) {
  const tasks = p.tasks.filter((t) => !id || t.assignedTo === id);
  const reviews = id ? p.tasks.flatMap((t) => t.reviews.filter((r) => r.id === id)) : [];
  const total = tasks.length + reviews.length;
  const completed =
    tasks.filter((t) => t.status === 'Done').length +
    reviews.filter((r) => r.result !== 'Pending').length;
  return { ...p, total, completed, remaining: total - completed };
}
export default function Progress({ user, projects }) {
  const [data, setData] = useState([]);
  const [failed, setFailed] = useState(false);
  const personal = user.role === 'Developer';
  const [member, setMember] = useState(personal ? user.id : '');
  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .get('/')
        .then((r) => {
          if (alive) {
            setData(r.data);
            setFailed(false);
          }
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    load();
    const timer = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [projects]);
  const members = [...new Map(data.flatMap((p) => p.members).map((m) => [m.id, m])).values()];
  const rows = data
    .filter((p) => personal || !member || p.members.some((m) => m.id === member))
    .map((p) => metrics(p, member));
  const done = rows.reduce((n, r) => n + r.completed, 0);
  const total = rows.reduce((n, r) => n + r.total, 0);
  if (!projects.length && !data.length) return null;
  return (
    <section className={panel + ' mb-6'}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="font-extrabold text-lg">
            {personal ? 'My progress' : 'Project progress'}
          </h2>
          <p className="text-xs text-slate-500">
            {member
              ? 'Assigned tasks and QA reviews. A submitted review counts as complete.'
              : 'Development tasks across active and completed sprints.'}
          </p>
        </div>
        {!personal && (
          <select
            aria-label="Progress by member"
            className={input}
            value={member}
            onChange={(e) => setMember(e.target.value)}
          >
            <option value="">All projects</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {failed && <p role="alert">Could not refresh progress.</p>}
      {data
        .filter((p) => p.due)
        .map((p) => (
          <Link
            className="block mt-3 p-3 rounded-xl bg-amber-50 text-amber-900 text-sm font-bold"
            key={p.id}
            to={'/projects/' + p.id + '/sprint?tab=Scrum'}
          >
            {p.name} · Daily Scrum is open — Submit update →
          </Link>
        ))}
      <div className="flex flex-wrap gap-6 mt-4 items-center">
        <div className="flex-1 min-w-0 basis-64">
          <div className="flex flex-wrap gap-4 text-xs font-bold mb-3">
            <span className="text-blue-700">● Completed {done}</span>
            <span className="text-slate-500">● Remaining {total - done}</span>
          </div>
          {total > 0 && (
            <ResponsiveContainer width="100%" height={Math.max(90, rows.length * 38 + 30)}>
              <BarChart data={rows} layout="vertical">
                <XAxis type="number" allowDecimals={false} fontSize={11} />
                <YAxis width={72} dataKey="key" type="category" fontSize={11} />
                <Tooltip />
                <Bar dataKey="completed" stackId="a" fill="#1d4ed8" barSize={18} />
                <Bar dataKey="remaining" stackId="a" fill="#cbd5e1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
          {!total && (
            <p className="text-sm text-slate-500">
              Progress will appear when assigned work starts.
            </p>
          )}
        </div>
        {!personal && total > 0 && (
          <div className="relative mx-auto">
            <PieChart width={142} height={142}>
              <Pie
                data={[
                  { value: done, fill: '#1d4ed8' },
                  { value: total - done, fill: '#cbd5e1' },
                ]}
                dataKey="value"
                innerRadius={46}
                outerRadius={65}
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
              />
            </PieChart>
            <b className="absolute inset-0 grid place-items-center text-xl">
              {Math.round((100 * done) / total)}%
            </b>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2 mt-2">
        {rows.map((p) => (
          <Link
            className="bg-slate-50 text-xs px-3 py-2 rounded-lg font-bold hover:text-blue-700"
            key={p.id}
            to={'/projects/' + p.id + '/sprint'}
          >
            {p.key} · {p.name} · {p.completed}/{p.total} ↗
          </Link>
        ))}
      </div>
    </section>
  );
}
