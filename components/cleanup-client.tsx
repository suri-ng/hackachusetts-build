'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CampaignPayload } from '@/lib/domain';
import { emptyCleanupState, finishCleanup, loadCleanups, saveAfter, saveBefore, type LocalCleanupState } from '@/lib/local-cleanups';
import { AppShell } from './app-shell';
import { CameraCapture } from './camera-capture';
import { Icon } from './icons';

type Stage = 'start' | 'camera-before' | 'review-before' | 'cleaning' | 'camera-after' | 'review-after' | 'verifying' | 'result';

export function CleanupClient({ data }: { data: CampaignPayload }) {
  const [local, setLocal] = useState<LocalCleanupState>(emptyCleanupState);
  const [stage, setStage] = useState<Stage>('start');
  const [photo, setPhoto] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef(false);
  const mounted = useRef(true);
  const reward = data.campaign.basePoints * data.campaign.pointsMultiplier;

  useEffect(() => {
    mounted.current = true;
    loadCleanups(data.user.id).then((state) => {
      if (!mounted.current) return;
      setLocal(state);
      setStage(state.draft?.after ? 'review-after' : state.draft ? 'cleaning' : 'start');
      setPhoto(state.draft?.after ?? '');
      setLoaded(true);
    }).catch((caught) => {
      if (mounted.current) setError(caught instanceof Error ? caught.message : 'Could not load your cleanup.');
    });
    return () => { mounted.current = false; };
  }, [data.user.id]);

  async function useBefore() {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError('');
    try {
      const next = await saveBefore(data.user.id, photo);
      if (!mounted.current) return;
      setLocal(next);
      setPhoto('');
      setStage('cleaning');
    } catch (caught) {
      if (mounted.current) setError(caught instanceof Error ? caught.message : 'Could not save the before photo.');
    } finally {
      operation.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function verify() {
    if (operation.current || !local.draft || !photo) return;
    operation.current = true;
    setBusy(true);
    setError('');
    const draftId = local.draft.id;
    try {
      const saved = await saveAfter(data.user.id, draftId, photo);
      if (!mounted.current) return;
      setLocal(saved);
      setStage('verifying');
      // Deliberate demo pause. No AI or remote photo processing is performed.
      await new Promise((resolve) => setTimeout(resolve, 1600));
      if (!mounted.current) return;
      const next = await finishCleanup(data.user.id, draftId, reward);
      if (!mounted.current) return;
      setLocal(next);
      setStage('result');
    } catch (caught) {
      if (!mounted.current) return;
      setStage('review-after');
      setError(caught instanceof Error ? caught.message : 'Could not finish your cleanup. Try again.');
    } finally {
      operation.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const camera = stage === 'camera-before' || stage === 'camera-after';
  const latest = local.history[0];
  const progress = data.campaign.progress + local.totalCompleted;

  return (
    <AppShell points={local.totalPoints} mode="seeded-demo" user={data.user}>
      {camera ? <CameraCapture
        phase={stage === 'camera-before' ? 'before' : 'after'}
        onCapture={(image) => { setPhoto(image); setError(''); setStage(stage === 'camera-before' ? 'review-before' : 'review-after'); }}
        onCancel={() => setStage(stage === 'camera-before' ? 'start' : local.draft?.after ? 'review-after' : 'cleaning')}
      /> : <div className={`cleanup-page ${stage === 'start' ? 'cleanup-landing' : ''}`}>
        {error && <div className="error-notice" role="alert">{error}{!loaded && <button className="text-button" onClick={() => window.location.reload()} type="button">Try again</button>}</div>}
        {!loaded ? <p className="muted" role="status">Getting ready…</p> : stage === 'start' ? <>
          <span className="eyebrow">A SMALL START. A CLEANER PLACE.</span>
          <h1>A little cleaner.<br />A little better.</h1>
          <p className="page-intro">Find a spot. Take a photo. Make a difference.</p>
          <button className="start-camera" type="button" onClick={() => setStage('camera-before')}>
            <span className="start-camera-icon"><Icon name="camera" size={60} /></span>
            <strong>Take before photo</strong><span>Start your cleanup</span>
          </button>
          <p className="capture-caption">Photograph the area before you start cleaning.</p>
          <div className="small-mission"><Icon name="location" size={19} /><span>{data.campaign.title}<small>Demo mission · +{reward} points per cleanup</small></span></div>
        </> : stage === 'review-before' ? <>
          <span className="eyebrow">01 / BEFORE</span><h1>Your starting point.</h1>
          <p className="page-intro">Can you see the litter and the area around it?</p>
          <img className="photo-review" src={photo} alt="Your captured before photo" />
          <button className="button button-primary wide-button" type="button" disabled={busy} onClick={useBefore}>{busy ? 'Saving…' : 'Use photo'}</button>
          <button className="text-button" type="button" disabled={busy} onClick={() => setStage('camera-before')}>Retake photo</button>
        </> : stage === 'cleaning' ? <>
          <span className="status-symbol"><Icon name="leaf" size={32} /></span><span className="eyebrow">BEFORE PHOTO SAVED</span>
          <h1>You can start<br />cleaning now!</h1><p className="page-intro">When you’re done, take a photo from the same angle.</p>
          <figure className="saved-before"><img src={local.draft?.before} alt="Your saved before photo" /><figcaption>Your before photo</figcaption></figure>
          <button className="button button-primary wide-button" type="button" onClick={() => { setPhoto(local.draft?.after ?? ''); setStage('camera-after'); }}>Done cleaning <Icon name="camera" size={21} /></button>
          <p className="capture-caption">Take your time. Your photo is saved on this device.</p>
        </> : stage === 'review-after' ? <>
          <span className="eyebrow">02 / AFTER</span><h1>Look at that difference.</h1><p className="page-intro">Same spot. A little more care.</p>
          <div className="photo-pair"><figure><img src={local.draft?.before} alt="Your captured before photo" /><figcaption>Before</figcaption></figure><figure><img src={photo} alt="Your captured after photo" /><figcaption>After</figcaption></figure></div>
          <button className="button button-primary wide-button" type="button" disabled={busy} onClick={verify}>Verify cleanup <Icon name="arrowRight" size={21} /></button>
          <button className="text-button" type="button" disabled={busy} onClick={() => setStage('camera-after')}>Retake after photo</button>
          <p className="demo-caption">Verification and rewards are simulated in this demo.</p>
        </> : stage === 'verifying' ? <div className="verification-state" role="status" aria-live="polite">
          <span className="verification-spinner" /><h1>Checking your cleanup…</h1><p className="page-intro">Just a moment.</p><p className="demo-caption">Demo verification · no AI analysis</p>
        </div> : stage === 'result' && latest ? <div className="completion-state" aria-live="polite">
          <span className="status-symbol"><Icon name="check" size={34} /></span><span className="eyebrow">NICE WORK</span><h1>Cleanup complete!</h1><p className="page-intro">One small corner. A visible difference.</p>
          <div className="photo-pair"><figure><img src={latest.before} alt="Completed cleanup before" /><figcaption>Before</figcaption></figure><figure><img src={latest.after} alt="Completed cleanup after" /><figcaption>After</figcaption></figure></div>
          <div className="earned-points">+{latest.points}<span>points earned</span></div>
          <div className="immediate-progress"><div><span>Community cleanups</span><strong><span className="previous-count">{progress - 1}</span> <Icon name="arrowRight" size={17} /> <span key={progress} className="new-count">{progress}</span><small> / {data.campaign.threshold}</small></strong></div><progress aria-label="Community cleanup progress" max={data.campaign.threshold} value={Math.min(progress, data.campaign.threshold)} /><p>Your cleanup added one to the campaign.</p></div>
          <button className="button button-primary wide-button" type="button" onClick={() => { setPhoto(''); setStage('start'); }}>Start another cleanup</button>
          <Link className="text-button" href="/impact">View history</Link><p className="demo-caption">Demo result · simulated verification and rewards</p>
        </div> : null}
      </div>}
    </AppShell>
  );
}
