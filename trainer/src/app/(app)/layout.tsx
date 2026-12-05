import { requirePageUser } from '@/lib/session';
import AppFrame from './AppFrame';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser('/');
  return <AppFrame user={user}>{children}</AppFrame>;
}
