'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CampaignPayload } from '@/lib/domain';
import { emptyCleanupState, loadCleanups, type LocalCleanupState } from '@/lib/local-cleanups';
import { AppShell } from './app-shell';
import { Icon } from './icons';
import { AnimatedNumber, AnimatedProgress } from './animated-metrics';

export function ProgressClient({ data }: { data: CampaignPayload }) {
  const reduceMotion = useReducedMotion();
  const [local, setLocal] = useState<LocalCleanupState>(emptyCleanupState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const load = () => loadCleanups(data.user.id).then((state) => {
      if (active) { setLocal(state); setReady(true); setError(''); }
    }).catch(() => { if (active) setError('Could not load your progress. Refresh to try again.'); });
    void load();
    window.addEventListener('focus', load);
    return () => { active = false; window.removeEventListener('focus', load); };
  }, [data.user.id]);
  const progress = data.campaign.progress + local.totalCompleted;
  return <AppShell points={local.totalPoints} mode="seeded-demo" user={data.user}>
    <div className="progress-page">
      <span className="eyebrow">ONE CLEANUP AT A TIME</span><h1>Your progress.</h1><p className="page-intro">Small actions add up.</p>
      {error ? <p role="alert" className="error-notice">{error}</p> : !ready ? <p role="status">Loading progress…</p> : <>
        <motion.div className="personal-stats" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}><div><Icon name="leaf" size={24} /><strong><AnimatedNumber value={local.totalPoints} from={0} /></strong><span>points earned</span></div><div><Icon name="check" size={24} /><strong><AnimatedNumber value={local.totalCompleted} from={0} /></strong><span>cleanups completed</span></div></motion.div>
        <motion.section className="community-progress" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: reduceMotion ? 0 : 0.12 }}><span className="eyebrow">DEMO COMMUNITY CAMPAIGN</span><h2>{data.campaign.title}</h2><div className="progress-summary"><strong><AnimatedNumber value={progress} from={data.campaign.progress} /><small> / {data.campaign.threshold} cleanups</small></strong><span>{local.totalCompleted} from you</span></div><AnimatedProgress label="Community campaign progress" max={data.campaign.threshold} value={progress} /><p>Starts with {data.campaign.progress} illustrative cleanups. Your completed cleanups add to this total.</p></motion.section>
        <section className="cleanup-history"><h2>Your cleanups</h2>{local.history.length ? <><p className="history-note">Your latest {local.history.length} cleanups, saved on this device.</p><div className="history-list">{local.history.map((item) => <article className="history-item" key={item.id}><div className="history-photo-pair"><figure><img src={item.before} alt="Before cleanup" /><figcaption>Before</figcaption></figure><figure><img src={item.after} alt="After cleanup" /><figcaption>After</figcaption></figure></div><div className="history-item-details"><div><h3>Cleanup complete</h3><time dateTime={item.completedAt}>{new Date(item.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></div><strong>+{item.points} pts</strong></div></article>)}</div></> : <div className="history-empty"><Icon name="camera" size={32} /><h3>Your first cleanup starts with a photo.</h3><Link href="/" className="button button-primary">Start a cleanup <Icon name="arrowRight" size={18} /></Link></div>}</section>
        <p className="demo-caption">Verification, points, and campaign content are simulated. Photos stay in this browser. Clearing site data removes your history.</p>
      </>}
    </div>
  </AppShell>;
}
