/** Whether `email` is on a comma-separated list of admin emails, ignoring case and spaces. An empty list admits nobody. */
export function isListed(email: string, list: string | undefined) {
  const wanted = email.trim().toLowerCase();
  return !!wanted && (list ?? '').split(',').some((e) => e.trim().toLowerCase() === wanted);
}
