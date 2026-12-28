import CourseMark from '@/components/ui/CourseMark';
import PauseSwitch from './PauseSwitch';
import '../../pause.css';

export interface DailyCourse {
  id: string;
  name: string;
  isPaused: boolean;
  /** Its moves due today: in today's round, or waiting while it is paused. */
  due: number;
}

function countNote({ isPaused, due }: DailyCourse) {
  if (isPaused) return due ? `Paused · ${due} waiting` : 'Paused';
  return due ? `${due} due today` : 'Nothing due today';
}

/** Every course with moves in the deck, each with a switch that keeps it in the daily round or pauses it. */
export default function DailyCourses({ courses }: { courses: DailyCourse[] }) {
  return (
    <fieldset id="daily-courses" className="daily-round">
      <legend>Courses in your daily round</legend>
      <p className="muted small">
        Recall asks the moves of the courses switched on, and Home suggests their lessons. A paused course keeps its progress and crowns, and you can
        still open it and play any chapter.
      </p>
      <ul className="daily-courses">
        {courses.map((c) => (
          <li key={c.id} className={`daily-course${c.isPaused ? ' daily-course--paused' : ''}`}>
            <CourseMark id={c.id} />
            <label className="daily-course__label">
              <span className="daily-course__text">
                <b>{c.name}</b>
                <span className="daily-course__count">{countNote(c)}</span>
              </span>
              <PauseSwitch openingId={c.id} name={c.name} isPaused={c.isPaused} />
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
