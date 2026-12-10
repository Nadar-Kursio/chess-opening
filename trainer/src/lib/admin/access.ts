import 'server-only';
import { notFound } from 'next/navigation';
import { requirePageUser } from '../session';
import { isListed } from './allowlist';

/* Who may open /admin: the accounts whose user ids ADMIN_USER_IDS lists, comma-separated (a restart
   picks up a change; no rebuild). Ids, not emails: sign-up doesn't verify an email, so anyone could
   claim a listed address that has no account yet. Signed-out visitors go to sign in, as on every
   page; a signed-in account that isn't listed gets the app's 404. Every admin page calls
   requireAdmin itself rather than trusting a shared layout to. */

export const isAdmin = (userId: string) => isListed(userId, process.env.ADMIN_USER_IDS);

export async function requireAdmin(path: string) {
  const user = await requirePageUser(path);
  if (!isAdmin(user.id)) notFound();
  return user;
}
