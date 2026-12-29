/* What the app says about a course in or out of daily Recall. One vocabulary everywhere: a course
   is "in Recall" or "out of Recall", and its moves are "due" either way. */

const moves = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/**
 * The line under a course's Recall switch. In the Recall page's list it names the course's count; on
 * the course band, where the count already shows, it says what switching does.
 */
export function recallNote({ isInRecall, due, onCover }: { isInRecall: boolean; due: number; onCover: boolean }) {
  if (onCover) {
    if (isInRecall) return 'Switch it off to keep its moves out of Recall. Your progress and crowns stay.';
    return due ? `Out of Recall, with ${moves(due)} due. Switch it back on to recall them.` : 'Out of Recall. Switch it back on any time.';
  }
  if (isInRecall) return due ? `${due} due today` : 'Nothing due today';
  return due ? `Out of Recall · ${due} due` : 'Out of Recall';
}

/** Home's line when any course is out of Recall: which, and how many of their moves are due. */
export function outOfRecallLine(names: string[], due: number) {
  const who = names.length === 1 ? `${names[0]} is out of Recall` : `${names.length} courses are out of Recall`;
  return due ? `${who} · ${moves(due)} due` : who;
}
