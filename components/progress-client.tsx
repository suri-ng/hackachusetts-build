'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CampaignPayload } from '@/lib/domain';
import { emptyCleanupState, loadCleanups, type LocalCleanupState } from '@/lib/local-cleanups';
import { AppShell } from './app-shell';
import { Icon } from './icons';

export function ProgressClient({ data }: { data: CampaignPayload }) {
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
        <div className="personal-stats"><div><Icon name="leaf" size={24} /><strong>{local.totalPoints.toLocaleString()}</strong><span>points earned</span></div><div><Icon name="check" size={24} /><strong>{local.totalCompleted}</strong><span>cleanups completed</span></div></div>
        <section className="community-progress"><span className="eyebrow">DEMO COMMUNITY CAMPAIGN</span><h2>{data.campaign.title}</h2><div className="progress-summary"><strong>{progress}<small> / {data.campaign.threshold} cleanups</small></strong><span>{local.totalCompleted} from you</span></div><progress aria-label="Community campaign progress" max={data.campaign.threshold} value={Math.min(progress, data.campaign.threshold)} /><p>Starts with {data.campaign.progress} illustrative cleanups. Your completed cleanups add to this total.</p></section>
        <section className="cleanup-history"><h2>Your cleanups</h2>{local.history.length ? <><p className="history-note">Your latest {local.history.length} cleanups, saved on this device.</p><div className="history-list">{local.history.map((item) => <article className="history-item" key={item.id}><div className="history-photo-pair"><figure><img src={item.before} alt="Before cleanup" /><figcaption>Before</figcaption></figure><figure><img src={item.after} alt="After cleanup" /><figcaption>After</figcaption></figure></div><div className="history-item-details"><div><h3>Cleanup complete</h3><time dateTime={item.completedAt}>{new Date(item.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></div><strong>+{item.points} pts</strong></div></article>)}</div></> : <div className="history-empty"><Icon name="camera" size={32} /><h3>Your first cleanup starts with a photo.</h3><Link href="/" className="button button-primary">Start a cleanup <Icon name="arrowRight" size={18} /></Link></div>}</section>
        <p className="demo-caption">Verification, points, and campaign content are simulated. Photos stay in this browser. Clearing site data removes your history.</p>
      </>}
    </div>
  </AppShell>;
}
