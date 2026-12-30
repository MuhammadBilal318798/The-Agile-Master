import { useState } from 'react';
import { panel, input, primary, secondary, date } from '../sprintApi';
const questions = {
  yesterday: 'What did you complete yesterday?',
  today: 'What will you work on today?',
  blockers: 'Are there any blockers? Enter “None” if there are no issues.',
};
export default function DailyScrum({ s, user, run }) {
  const [selected, setSelected] = useState(0);
  const n = selected || s.round;
  const personal = user.role === 'Developer';
  const active = s.phase === 'Active';
  const session = (i) => date(new Date(s.startedAt).getTime() + i * s.interval);
  const members = s.members.filter((m) => !personal || m.id === user.id);
  const entries = s.answers.filter((a) => a.round === n);
  const canSubmit = active && n === s.round && n > 0;
  return (
    <div className={panel + ' space-y-5'}>
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h2 className="text-lg font-extrabold">Daily Scrum</h2>
        {active && (
          <p className="text-sm font-bold text-blue-700">Next session · {session(s.round + 1)}</p>
        )}
      </div>
      {!n ? (
        <p>
          {active
            ? 'The first session has not opened yet.'
            : 'No sessions were scheduled before completion.'}
        </p>
      ) : (
        <>
          <div className="flex gap-3 flex-wrap items-center text-sm">
            <button disabled={n <= 1} className={secondary} onClick={() => setSelected(n - 1)}>
              ← Previous
            </button>
            <strong>
              Session {n} · {session(n)}
            </strong>
            {n < s.round && (
              <>
                <button className={secondary} onClick={() => setSelected(n + 1)}>
                  Next →
                </button>
                <button className={secondary} onClick={() => setSelected(0)}>
                  Latest
                </button>
              </>
            )}
            {!personal && (
              <strong className="ml-auto">
                {entries.length}/{members.length} submitted
              </strong>
            )}
          </div>
          {members.map((m) => {
            const a = entries.find((x) => x.id === m.id);
            return (
              <div key={m.id} className="bg-slate-50 rounded-xl p-4 text-sm">
                <h3 className="font-bold mb-2">
                  {m.name} · {a ? 'Submitted ' + date(a.at) : canSubmit ? 'Pending' : 'Missed'}
                </h3>
                {a
                  ? Object.keys(questions).map((k) => (
                      <p key={k} className="mb-2 whitespace-pre-wrap break-words">
                        <b className="capitalize">{k}</b> — {a[k]}
                      </p>
                    ))
                  : personal &&
                    canSubmit && (
                      <form
                        key={n}
                        className="grid gap-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          run('answer', {
                            round: n,
                            ...Object.fromEntries(new FormData(e.currentTarget)),
                          });
                        }}
                      >
                        {Object.entries(questions).map(([k, q]) => (
                          <label key={k}>
                            {q}
                            <textarea
                              className={input + ' block w-full mt-1'}
                              required
                              name={k}
                              maxLength={1000}
                            />
                          </label>
                        ))}
                        <button className={primary}>Submit update</button>
                      </form>
                    )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
