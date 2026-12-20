'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CampaignPayload } from '@/lib/domain';
import { emptyCleanupState, finishCleanup, loadCleanups, saveAfter, saveBefore, type LocalCleanupState } from '@/lib/local-cleanups';
import { AppShell } from './app-shell';
import { CameraCapture } from './camera-capture';
import { Icon } from './icons';
import { AnimatedNumber, AnimatedProgress } from './animated-metrics';
import { celebrate } from './confetti';

type Stage = 'start' | 'camera-before' | 'review-before' | 'cleaning' | 'camera-after' | 'review-after' | 'verifying' | 'result';

export function CleanupClient({ data }: { data: CampaignPayload }) {
  const reduceMotion = useReducedMotion();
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
      if (!reduceMotion) {
        try { celebrate(); } catch { /* A visual effect must never interrupt a completed cleanup. */ }
      }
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
      <motion.div key={stage}
        initial={reduceMotion ? false : { opacity: 0, y: 16, filter: 'blur(3px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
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
          <motion.button className="start-camera" type="button" onClick={() => setStage('camera-before')}
            whileHover={reduceMotion ? undefined : { scale: 1.025, y: -3 }}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 350, damping: 22 }}
          >
            <motion.span className="start-camera-icon"
              initial={reduceMotion ? false : { scale: 0.7, rotate: -12 }} animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 15, delay: 0.12 }}
            ><Icon name="camera" size={60} /></motion.span>
            <strong>Take before photo</strong><span>Start your cleanup</span>
          </motion.button>
          <p className="capture-caption">Photograph the area before you start cleaning.</p>
          <div className="small-mission"><Icon name="location" size={19} /><span>{data.campaign.title}<small>Demo mission · +{reward} points per cleanup</small></span></div>
        </> : stage === 'review-before' ? <>
          <span className="eyebrow">01 / BEFORE</span><h1>Your starting point.</h1>
          <p className="page-intro">Can you see the litter and the area around it?</p>
          <motion.img className="photo-review" src={photo} alt="Your captured before photo"
            initial={reduceMotion ? false : { scale: 0.97, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.35 }} />
          <button className="button button-primary wide-button" type="button" disabled={busy} onClick={useBefore}>{busy ? 'Saving…' : 'Use photo'}</button>
          <button className="text-button" type="button" disabled={busy} onClick={() => setStage('camera-before')}>Retake photo</button>
        </> : stage === 'cleaning' ? <>
          <motion.span className="status-symbol"
            initial={reduceMotion ? false : { scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 250, damping: 15 }}
          ><Icon name="leaf" size={32} /></motion.span><span className="eyebrow">BEFORE PHOTO SAVED</span>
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
          <div className="verification-preview" aria-hidden="true">
            <img src={local.draft?.before} alt="" /><img src={photo} alt="" /><span className="verification-scan" />
          </div>
          <span className="verification-spinner" /><h1>Checking your cleanup…</h1>
          <div className="verification-beats" aria-hidden="true">
            {['Before photo saved', 'After photo saved', 'Preparing your demo result'].map((text, index) => <motion.span key={text}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.35, duration: 0.25 }}
            ><Icon name="check" size={15} />{text}</motion.span>)}
          </div>
          <p className="demo-caption">Demo verification · no AI analysis</p>
        </div> : stage === 'result' && latest ? <div className="completion-state" aria-live="polite">
          <motion.span className="status-symbol success-symbol"
            initial={reduceMotion ? false : { scale: 0.3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 0.08 }}
          ><Icon name="check" size={34} /><span className="success-spark spark-one"><Icon name="sparkles" size={21} /></span><span className="success-spark spark-two"><Icon name="star" size={15} /></span></motion.span>
          <span className="eyebrow">NICE WORK</span><h1>Cleanup complete!</h1><p className="page-intro">One small corner. A visible difference.</p>
          <div className="photo-pair"><figure><img src={latest.before} alt="Completed cleanup before" /><figcaption>Before</figcaption></figure><figure><img src={latest.after} alt="Completed cleanup after" /><figcaption>After</figcaption></figure></div>
          <motion.div className="earned-points"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.8, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 17, delay: 0.15 }}
          ><AnimatedNumber value={latest.points} from={0} prefix="+" /><span className="earned-label">points earned</span></motion.div>
          <motion.div className="immediate-progress"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: reduceMotion ? 0 : 0.25 }}
          ><div><span>Community cleanups</span><strong><span className="previous-count">{progress - 1}</span> <Icon name="arrowRight" size={17} /> <span key={progress} className="new-count"><AnimatedNumber value={progress} from={progress - 1} /></span><small> / {data.campaign.threshold}</small></strong></div><AnimatedProgress label="Community cleanup progress" max={data.campaign.threshold} value={progress} from={progress - 1} /><p><span className="contribution-pop">+1</span> Your cleanup added one to the campaign.</p></motion.div>
          <button className="button button-primary wide-button" type="button" onClick={() => { setPhoto(''); setStage('start'); }}>Start another cleanup</button>
          <Link className="text-button" href="/impact">View history</Link><p className="demo-caption">Demo result · simulated verification and rewards</p>
        </div> : null}
      </div>}
      </motion.div>
    </AppShell>
  );
}
