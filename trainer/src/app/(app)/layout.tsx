import Link from 'next/link';
import OutboxSync from '@/components/OutboxSync';
import LevelChip from '@/components/fun/LevelChip';
import HeaderMascot from '@/components/mascot/HeaderMascot';
import { Flame } from '@/components/ui/icons';
import { countDue, endOfDay } from '@/lib/cards';
import { getPulse, learnerTimezone } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import NavLinks, { TabBar } from './NavLinks';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser('/');
  const tz = await learnerTimezone();
  const [pulse, due] = await Promise.all([getPulse(user.id), countDue(user.id, endOfDay(tz))]);
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <Link href="/" className="brand">
            <span className="brand__mark" aria-hidden="true">
              <img src="/pieces/wN.svg" alt="" />
            </span>
            <span className="brand__name">ChessLab</span>
          </Link>
          <NavLinks due={due} />
          <div className="topbar__stats">
            <span
              className={`streak${pulse.streak ? '' : ' streak--cold'}`}
              title={`${pulse.today} of ${pulse.goal} moves today`}
              role="img"
              aria-label={pulse.streak ? `${pulse.streak}-day streak` : 'No streak yet'}
            >
              <Flame size={18} />
              {pulse.streak}
              <span className="streak__unit">{pulse.streak === 1 ? 'day' : 'days'}</span>
            </span>
            <LevelChip userId={user.id} />
            <HeaderMascot userId={user.id} initial={(user.name || user.email).slice(0, 1).toUpperCase()} />
          </div>
        </div>
      </header>
      <div className="app__main">{children}</div>
      <TabBar due={due} />
      <OutboxSync userId={user.id} showWaiting />
    </div>
  );
}
