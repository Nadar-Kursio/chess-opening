/* Every course gets one of eight cover colours, picked by a hash of its id so a new opening needs
   no code. FNV-1a happens to give the seven repertoire courses seven different colours. */
export const COVER_COUNT = 8;

export function coverIndex(id: string) {
  let x = 2166136261;
  for (const c of id) {
    x ^= c.charCodeAt(0);
    x = Math.imul(x, 16777619) >>> 0;
  }
  return x % COVER_COUNT;
}
