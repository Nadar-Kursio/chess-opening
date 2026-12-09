/** Whether `id` is on a comma-separated list of ids, spaces around each ignored. An empty list admits nobody. */
export function isListed(id: string, list: string | undefined) {
  return !!id && (list ?? '').split(',').some((listed) => listed.trim() === id);
}
