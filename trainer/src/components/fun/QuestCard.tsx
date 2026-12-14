import Link from 'next/link';
import { getFun } from '@/lib/fun';
import { questDoors } from '@/lib/questDoors';
import type { QuestState } from '@/lib/quests';
import { XP } from '@/lib/xp';
import '@/app/fun.css';
import '@/app/daily.css';

/** Today's three quests. `wide` lays them side by side, for a strip across Home. An open quest opens its session. */
export default async function QuestCard({ userId, wide = false }: { userId: string; wide?: boolean }) {
  const [{ quests, questsDone }, doors] = await Promise.all([getFun(userId), questDoors(userId)]);
  const done = quests.filter((q) => q.done).length;
  return (
    <section className={`card quests${wide ? ' quests--wide' : ''}${questsDone ? ' quests--done' : ''}`} aria-labelledby="quests-title">
      <div className="quests__head">
        <h3 id="quests-title">Daily quests</h3>
        <span className="quests__count">{done}/3</span>
      </div>
      <ul className="quests__list">
        {quests.map((q) => {
          const door = doors.get(q.id);
          return (
            <li key={q.id}>
              {door ? (
                <Link href={door.href} className="quest" aria-label={`${q.title}, ${q.value} of ${q.goal}: ${door.where}`}>
                  <QuestRow q={q} where={door.where} />
                </Link>
              ) : (
                <div className="quest quest--done" aria-label={`${q.title}: done`}>
                  <QuestRow q={q} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="quests__foot">
        {questsDone ? `All three cleared: +${XP.questDay} XP bonus. New quests tomorrow.` : `Clear all three for a ${XP.questDay} XP bonus.`}
      </p>
    </section>
  );
}

function QuestRow({ q, where }: { q: QuestState; where?: string }) {
  return (
    <>
      <span className="quest__check" aria-hidden="true">
        {q.done ? (
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </span>
      <span className="quest__body">
        <span className="quest__title">{q.title}</span>
        <span className="quest__bar" aria-hidden="true">
          <span style={{ width: `${Math.max(q.done ? 100 : 4, q.share * 100)}%` }} />
        </span>
        {where ? <span className="quest__where">{where}</span> : null}
      </span>
      <span className="quest__n">{q.done ? `+${XP.quest} XP` : `${q.value}/${q.goal}`}</span>
    </>
  );
}
