import { useState } from 'react';
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { GripVertical } from 'lucide-react';
import { panel, input, primary, secondary } from '../sprintApi';

function Column({ name, tasks, index, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: name });
  return (
    <section
      ref={setNodeRef}
      className={
        'rounded-2xl border p-3 min-h-44 ' +
        (isOver ? 'bg-blue-100 border-blue-400' : 'bg-white/75 border-slate-200')
      }
    >
      <h3 className="flex items-center gap-2 p-2 font-extrabold text-sm mb-2">
        <span
          className={
            'rounded-full w-2.5 h-2.5 ' +
            ({ Done: 'bg-emerald-500', Rejected: 'bg-red-500' }[name] ||
              ['bg-slate-400', 'bg-blue-500', 'bg-amber-500'][index])
          }
        />
        {name}
        <span className="ml-auto bg-white rounded-full px-2">{tasks.length}</span>
      </h3>
      {children}
      {!tasks.length && (
        <div className="rounded-xl border border-dashed border-slate-300 text-center p-5 text-slate-500 text-xs">
          No tasks
        </div>
      )}
    </section>
  );
}
function Card({ task: t, story, person, actions, move }) {
  const movable = Object.keys(actions).length > 0;
  const { setNodeRef, attributes, listeners, transform } = useDraggable({
    id: t.id,
    disabled: !movable,
  });
  return (
    <article
      ref={setNodeRef}
      style={
        transform
          ? { transform: 'translate3d(' + transform.x + 'px,' + transform.y + 'px,0)', zIndex: 20 }
          : undefined
      }
      className="relative bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-3 text-sm break-words"
    >
      <div className="flex gap-1 items-start text-blue-700 font-bold text-xs">
        {story?.key} · {story?.priority}
        {movable && (
          <button
            className="ml-auto touch-none cursor-grab p-1"
            {...attributes}
            {...listeners}
            aria-label={'Drag ' + t.title}
          >
            <GripVertical size={18} />
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">{story?.title}</p>
      <h4 className="font-extrabold mt-2">{t.title}</h4>
      <p className="text-xs mt-3">Developer · {person(t.assignedTo)}</p>
      {t.tester && <p className="text-xs mt-1">QA · {person(t.tester)}</p>}
      {t.reviews
        .filter((r) => r.note)
        .map((r) => (
          <p key={r.sequence} className="bg-rose-50 text-rose-800 mt-3 p-2 rounded-lg text-xs">
            <strong>Rejected by {person(r.id)}</strong>
            <br />
            {r.note}
          </p>
        ))}
      {movable && (
        <div className="mt-3 flex gap-2 flex-wrap">
          {Object.entries(actions).map(([target, action]) => (
            <button key={target} className={secondary} onClick={() => move(t.id, target)}>
              {
                { begin: 'Start work', test: 'Send to QA', approve: 'Approve', reject: 'Reject' }[
                  action
                ]
              }
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
export default function Board({ s, user, testing, run }) {
  const [member, setMember] = useState('');
  const [reject, setReject] = useState('');
  const [hint, setHint] = useState('');
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const personal = user.role === 'Developer';
  const names = testing
    ? ['To Do', 'Rejected', 'Done']
    : ['To Do', 'In Progress', 'Under Testing', 'Done'];
  const person = (id) => s.members.find((m) => m.id === id)?.name;
  const tasks = s.tasks.filter((t) =>
    personal
      ? testing
        ? t.reviews.some((r) => r.id === user.id)
        : t.assignedTo === user.id
      : !member || [t.assignedTo, t.tester].includes(member),
  );
  function column(t) {
    if (!testing) return t.status;
    return { Pending: 'To Do', Approved: 'Done', Rejected: 'Rejected' }[
      t.reviews.filter((r) => r.id === user.id).at(-1).result
    ];
  }
  function actions(t) {
    if (!personal || s.phase !== 'Active') return {};
    if (testing) return column(t) === 'To Do' ? { Rejected: 'reject', Done: 'approve' } : {};
    return (
      { 'To Do': { 'In Progress': 'begin' }, 'In Progress': { 'Under Testing': 'test' } }[
        t.status
      ] || {}
    );
  }
  function move(task, target) {
    const t = tasks.find((x) => x.id === task);
    if (!t || column(t) === target) return;
    const action = actions(t)[target];
    if (!action) return setHint('Choose a valid next column. Only QA can approve a task.');
    setHint('');
    if (action === 'reject') setReject(task);
    else run(action, { task });
  }
  return (
    <>
      <div className={panel + ' mb-4 flex gap-3 items-center flex-wrap justify-between'}>
        <h2 className="font-bold">
          {testing ? 'My QA board' : personal ? 'My development board' : 'Team board'}
        </h2>
        {!personal ? (
          <select
            aria-label="Filter by member"
            className={input}
            value={member}
            onChange={(e) => setMember(e.target.value)}
          >
            <option value="">All members</option>
            {s.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-slate-500">
            {s.open
              ? 'Drag a task by its handle or use the action buttons.'
              : 'Sprint history · Read only'}
          </p>
        )}
        {hint && (
          <p role="alert" className="text-amber-800 text-sm">
            {hint}
          </p>
        )}
      </div>
      <DndContext
        sensors={sensors}
        onDragEnd={({ active, over }) => over && move(active.id, over.id)}
      >
        <div
          className={'grid gap-4 ' + (testing ? 'md:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4')}
        >
          {names.map((name, index) => {
            const list = tasks.filter((t) => column(t) === name);
            return (
              <Column key={name} name={name} tasks={list} index={index}>
                {list.map((task) => (
                  <Card
                    key={task.id}
                    {...{ task, person, move }}
                    story={s.stories.find((i) => i.id === task.story)}
                    actions={actions(task)}
                  />
                ))}
              </Column>
            );
          })}
        </div>
      </DndContext>
      {reject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            role="dialog"
            aria-label="Reject task"
            className={panel + ' grid gap-4 w-full max-w-md'}
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run('reject', { task: reject, note: e.currentTarget.note.value }))
                setReject('');
            }}
          >
            <strong>Return task to developer</strong>
            <textarea
              autoFocus
              required
              name="note"
              maxLength={1000}
              placeholder="Describe the issue and expected result"
              className={input}
            />
            <button className={primary}>Return with reason</button>
            <button type="button" className={secondary} onClick={() => setReject('')}>
              Cancel
            </button>
          </form>
        </div>
      )}
    </>
  );
}
