/* What the app says about a course in or out of daily Recall. One vocabulary everywhere: a course
   is "in Recall" or "out of Recall", and its moves are "due" either way. */

const moves = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/**
 * The line under a course's Recall switch. In the Recall page's list it names the course's count, or
 * none (`due` null) while a flip is saving and the count is the other state's. On the course band,
 * where the count and its Recall link already show, it says what switching does, and points at that
 * link only while there is one.
 */
export function recallNote({ isInRecall, due, onCover }: { isInRecall: boolean; due: number | null; onCover: boolean }) {
  if (onCover) {
    if (isInRecall) return 'Switch it off to keep its moves out of Recall. Your progress and crowns stay.';
    return due
      ? 'Out of Recall: your daily round skips its moves. You can still recall them here, or switch it back on.'
      : 'Out of Recall: your daily round skips its moves. Switch it back on any time.';
  }
  if (due === null) return isInRecall ? 'In Recall' : 'Out of Recall';
  if (isInRecall) return due ? `${due} due today` : 'Nothing due today';
  return due ? `Out of Recall · ${due} due` : 'Out of Recall';
}

/** Home's line when any course is out of Recall: which, and how many of their moves are due. */
export function outOfRecallLine(names: string[], due: number) {
  const who = names.length === 1 ? `${names[0]} is out of Recall` : `${names.length} courses are out of Recall`;
  return due ? `${who} · ${moves(due)} due` : who;
}
