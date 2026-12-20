'use client';

import { useEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';

export function AnimatedNumber({ value, from = value, prefix = '' }: {
  value: number;
  from?: number;
  prefix?: string;
}) {
  const reduceMotion = useReducedMotion();
  const previous = useRef(from);
  const [shown, setShown] = useState(from);

  useEffect(() => {
    const start = previous.current;
    if (reduceMotion) { previous.current = value; setShown(value); return; }
    const controls = animate(start, value, {
      duration: 0.85,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => { previous.current = latest; setShown(Math.round(latest)); },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return <span className="animated-number">
    <span aria-hidden="true">{prefix}{shown.toLocaleString()}</span>
    <span className="sr-only">{prefix}{value.toLocaleString()}</span>
  </span>;
}

export function AnimatedProgress({ value, max, from = 0, label }: {
  value: number;
  max: number;
  from?: number;
  label: string;
}) {
  const reduceMotion = useReducedMotion();
  const percent = (amount: number) => `${Math.min(100, Math.max(0, amount / max * 100))}%`;
  return <div className="animated-progress">
    <progress className="sr-only" aria-label={label} max={max} value={Math.min(value, max)} />
    <div className="animated-progress-track" aria-hidden="true">
      <motion.div className="animated-progress-fill"
        initial={reduceMotion ? false : { width: percent(from) }}
        animate={{ width: percent(value) }}
        transition={{ duration: reduceMotion ? 0 : 1, ease: [0.22, 1, 0.36, 1], delay: reduceMotion ? 0 : 0.2 }}
      ><span className="progress-tip" /></motion.div>
    </div>
  </div>;
}
