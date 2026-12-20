'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import type { DataMode, DemoUserView } from '@/lib/domain';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import { supabaseAuthConfigured } from '@/lib/supabase/public-config';
import { Icon, SproutLogo, type IconName } from './icons';
import { AnimatedNumber } from './animated-metrics';

const nav: Array<{ href: string; label: string; icon: IconName }> = [
  { href: '/', label: 'Clean up', icon: 'camera' },
  { href: '/impact', label: 'Progress', icon: 'impact' },
];

export function AppShell({
  children,
  points,
  mode,
  user,
}: {
  children: React.ReactNode;
  points: number;
  mode: DataMode;
  user: Pick<DemoUserView, 'username' | 'initials'>;
}) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const authEnabled = supabaseAuthConfigured();

  async function signOut() {
    const supabase = getBrowserSupabaseClient();
    if (!supabase || signingOut) return;
    setSigningOut(true);
    await supabase.auth.signOut({ scope: 'local' });
    router.replace('/login');
    router.refresh();
  }
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand-lockup" aria-label="Sprout home">
            <SproutLogo height={35} />
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {nav.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={active ? 'nav-link active' : 'nav-link'}>
                  {active && <motion.span layoutId="nav-active" className="nav-active-pill" />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="header-actions">
            <span className="demo-chip">{mode === 'supabase' ? 'Live' : 'Demo'}</span>
            <Link href="/impact" className="points-pill" aria-label={`${points.toLocaleString()} Sprout points`}>
              <Icon name="leaf" size={17} />
              <motion.strong key={points}
                initial={reduceMotion ? false : { scale: 1.2 }} animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 330, damping: 16 }}
              ><AnimatedNumber value={points} /></motion.strong>
            </Link>
            {authEnabled ? (
              <div className="account-actions">
                <span className="account-name">@{user.username}</span>
                <span className="avatar" aria-hidden="true">{user.initials}</span>
                <button
                  className="logout-button"
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  aria-label={`Log out @${user.username}`}
                >
                  {signingOut ? 'Leaving…' : 'Log out'}
                </button>
              </div>
            ) : (
              <Link href="/impact" className="avatar" aria-label="Open your progress">{user.initials}</Link>
            )}
          </div>
        </div>
      </header>
      <motion.main key={pathname} id="main-content" className="main-content"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
      >{children}</motion.main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={active ? 'mobile-nav-link active' : 'mobile-nav-link'}>
              {active && <motion.span layoutId="mobile-nav-active" className="mobile-nav-active-pill"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
              <span className="mobile-nav-icon"><Icon name={item.icon} size={21} /></span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
