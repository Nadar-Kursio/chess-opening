import Link from 'next/link';
import OutboxSync from '@/components/OutboxSync';
import LevelChip from '@/components/fun/LevelChip';
import HeaderMascot from '@/components/mascot/HeaderMascot';
import { Flame } from '@/components/ui/icons';
import { countDue, endOfDay } from '@/lib/cards';
import { getPulse, learnerTimezone } from '@/lib/progress';
import NavLinks, { TabBar } from './NavLinks';

/** The signed-in chrome around a page: the header, the phone's tab bar and the outbox. The 404 page
    wears it too, so a wrong address still leaves the learner inside the app. */
export default async function AppFrame({ user, children }: { user: { id: string; name: string; email: string }; children: React.ReactNode }) {
  const tz = await learnerTimezone();
  const [pulse, due] = await Promise.all([getPulse(user.id), countDue(user.id, endOfDay(tz))]);
  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar__inner">
          <Link href="/" className="brand" aria-label="ChessLab">
            <span className="brand__mark" aria-hidden="true">
              <img src="/pieces/wN.svg" alt="" />
            </span>
            <span className="brand__name">ChessLab</span>
          </Link>
          <NavLinks due={due} />
          <div className="topbar__stats">
            <span
              className={`streak${pulse.streak ? '' : ' streak--cold'}`}
              title={pulse.today >= pulse.goal ? `${pulse.today} moves today, goal met` : `${pulse.today} of ${pulse.goal} moves today`}
              role="img"
              aria-label={pulse.streak ? `${pulse.streak}-day streak` : 'No streak yet'}
            >
              <Flame size={18} />
              {pulse.streak ? (
                <>
                  {pulse.streak}
                  <span className="streak__unit">{pulse.streak === 1 ? 'day' : 'days'}</span>
                </>
              ) : (
                <span className="streak__unit streak__none">No streak yet</span>
              )}
            </span>
            <LevelChip userId={user.id} />
            <HeaderMascot userId={user.id} initial={(user.name || user.email).slice(0, 1).toUpperCase()} />
          </div>
        </div>
      </header>
      <div className="app__main" id="main" tabIndex={-1}>
        {children}
      </div>
      <TabBar due={due} />
      <OutboxSync userId={user.id} showWaiting />
    </div>
  );
}
