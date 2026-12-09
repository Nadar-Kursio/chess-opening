import 'server-only';
import { notFound } from 'next/navigation';
import { requirePageUser } from '../session';
import { isListed } from './allowlist';

/* Who may open /admin: the accounts whose emails ADMIN_EMAILS lists, comma-separated (a restart
   picks up a change; no rebuild). Signed-out visitors go to sign in, as on every page; a signed-in
   account that isn't listed gets the app's 404, so the area's existence isn't given away. Every
   admin page calls requireAdmin itself rather than trusting a shared layout to. */

export async function requireAdmin(path: string) {
  const user = await requirePageUser(path);
  if (!isListed(user.email, process.env.ADMIN_EMAILS)) notFound();
  return user;
}
