'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

export function CameraCapture({ phase, onCapture, onCancel }: {
  phase: 'before' | 'after';
  onCapture: (photo: string) => void;
  onCancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    setReady(false);
    setError('');
    async function start() {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('Open Sprout on localhost or an HTTPS address to use the camera.');
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1600 }, height: { ideal: 1200 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play();
        }
      } catch (caught) {
        if (cancelled) return;
        stream?.getTracks().forEach((track) => track.stop());
        const name = caught && typeof caught === 'object' && 'name' in caught ? String(caught.name) : '';
        setError(name === 'NotAllowedError'
          ? 'Camera access is blocked. Allow the camera in your browser settings, then try again.'
          : name === 'NotFoundError'
            ? 'No camera was found. Open Sprout on a device with a camera.'
            : name === 'NotReadableError'
              ? 'The camera is busy. Close other apps using it, then try again.'
              : caught instanceof Error ? caught.message : 'Could not open the camera. Please try again.');
      }
    }
    void start();
    return () => { cancelled = true; stream?.getTracks().forEach((track) => track.stop()); };
  }, [facing, attempt]);

  function capture() {
    const source = video.current;
    if (!source || !ready || !source.videoWidth || !source.videoHeight) return;
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1600 / Math.max(source.videoWidth, source.videoHeight));
      canvas.width = Math.round(source.videoWidth * scale);
      canvas.height = Math.round(source.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not capture a photo. Please try again.');
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      onCapture(canvas.toDataURL('image/jpeg', 0.85));
    } catch {
      setError('Could not capture a photo. Please try again.');
    }
  }

  return (
    <section className="camera-screen" aria-label={`${phase} photo camera`}>
      <div className="camera-topline">
        <button className="camera-text-button" onClick={onCancel} type="button"><Icon name="arrowLeft" size={20} /> Back</button>
        <span>{phase === 'before' ? 'Before photo' : 'After photo'}</span>
        <button className="camera-text-button" onClick={() => setFacing((value) => value === 'environment' ? 'user' : 'environment')} aria-label="Switch camera" type="button"><Icon name="reset" size={22} /></button>
      </div>
      <div className="camera-viewfinder">
        <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} aria-label="Live camera preview" />
        {!ready && !error && <p className="camera-message" role="status">Opening camera…</p>}
        {error && <div className="camera-message"><p role="alert">{error}</p><button className="button button-light" onClick={() => setAttempt((value) => value + 1)} type="button">Try again</button></div>}
        {ready && !error && <div className="viewfinder-guide" aria-hidden="true" />}
      </div>
      <div className="camera-bottom">
        <p>{phase === 'before' ? 'Keep the whole cleanup area in frame.' : 'Match the angle of your before photo.'}</p>
        <button className="shutter" type="button" onClick={capture} disabled={!ready || Boolean(error)} aria-label={`Take ${phase} photo`}><span /></button>
      </div>
    </section>
  );
}
