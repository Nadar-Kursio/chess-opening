import { redirect } from 'next/navigation';
import { getToday } from '@/lib/daily';
import { getSession } from '@/lib/session';
import { finishedFrom, liveNext } from '@/lib/today';

/** An end screen's "next" button: wherever the plan goes now, so a label read minutes ago still lands on today's real next thing. */
export async function GET(request: Request) {
  const user = (await getSession())?.user;
  if (!user) redirect('/sign-in');
  const { input } = await getToday(user.id);
  redirect(liveNext(input, finishedFrom(new URL(request.url).searchParams)));
}
