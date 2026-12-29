/* What the app says about a course, or one lesson of it, in or out of daily Recall. One vocabulary
   everywhere: a course or a lesson is "in Recall" or "out of Recall", and its moves are "due" either way. */

const moves = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/**
 * The line under a Recall switch. In the Recall page's list it names the course's or the lesson's
 * count, or none (`due` null) while a flip is saving and the count is the other state's. On the
 * course band, and on a lesson's own panel (`onLesson`), where the count and its Recall link already
 * show, it says what switching does, and points at that link only while there is one. A lesson of a
 * course out of Recall (`isCourseOut`) is out with it, whatever its own switch says.
 */
export function recallNote({
  isInRecall,
  due,
  onCover,
  onLesson = false,
  isCourseOut = false,
}: {
  isInRecall: boolean;
  due: number | null;
  onCover: boolean;
  onLesson?: boolean;
  isCourseOut?: boolean;
}) {
  if (onLesson && isCourseOut) return 'The course is out of Recall, so this lesson’s moves are too.';
  if (onCover || onLesson) {
    if (isInRecall) return onLesson ? 'Switch it off to keep the moves only this lesson teaches out of Recall.' : 'Switch it off to keep its moves out of Recall. Your progress and crowns stay.';
    return due
      ? 'Out of Recall: your daily round skips its moves. You can still recall them here, or switch it back on.'
      : 'Out of Recall: your daily round skips its moves. Switch it back on any time.';
  }
  if (due === null) return isInRecall ? 'In Recall' : 'Out of Recall';
  if (isInRecall) return due ? `${due} due today` : 'Nothing due today';
  return due ? `Out of Recall · ${due} due` : 'Out of Recall';
}

/**
 * Home's line when any course or lesson is out of Recall: which course, or how many, how many lessons
 * of the courses still in, and how many of their moves are due.
 */
export function outOfRecallLine(names: string[], due: number, lessons = 0) {
  const courses = names.length === 1 ? names[0] : names.length ? `${names.length} courses` : null;
  const lessonCount = lessons ? `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}` : null;
  const isOne = (names.length === 1 && !lessons) || (!names.length && lessons === 1);
  const who = `${[courses, lessonCount].filter(Boolean).join(' and ')} ${isOne ? 'is' : 'are'} out of Recall`;
  return due ? `${who} · ${moves(due)} due` : who;
}
