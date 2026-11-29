'use client';

import { useEffect, useRef } from 'react';
import styles from '@/app/slots/Slots.module.css';

type Cell = { reel: number; row: number };

function flightFrames(ox: number, oy: number, tx: number, ty: number, arc: number): Keyframe[] {
  const steps = 16;
  const frames: Keyframe[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const travel = t < 0.12 ? (t / 0.12) * 0.05 : 0.05 + ((t - 0.12) / 0.88) ** 0.78 * 0.95;
    const lift = Math.sin(Math.min(1, travel) * Math.PI) * arc;
    const x = ox + (tx - ox) * travel;
    const y = oy + (ty - oy) * travel - lift;
    const born = Math.min(1, t / 0.08);
    const fade = t > 0.94 ? 1 - (t - 0.94) / 0.06 : 1;
    frames.push({
      offset: t,
      opacity: born * fade,
      transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${-40 + travel * 420}deg) scale(${0.42 + born * 0.5 + Math.sin(travel * Math.PI) * 0.18})`,
    });
  }
  frames[frames.length - 1] = {
    offset: 1,
    opacity: 0,
    transform: `translate(${tx}px, ${ty}px) translate(-50%, -50%) rotate(18deg) scale(0.94)`,
  };
  return frames;
}

function shadowFrames(ox: number, oy: number, tx: number, ty: number): Keyframe[] {
  const steps = 16;
  const frames: Keyframe[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const travel = t < 0.12 ? (t / 0.12) * 0.05 : 0.05 + ((t - 0.12) / 0.88) ** 0.78 * 0.95;
    const x = ox + (tx - ox) * travel;
    const y = oy + (ty - oy) * travel;
    const height = Math.sin(Math.min(1, travel) * Math.PI);
    frames.push({
      offset: t,
      opacity: (0.28 + (1 - height) * 0.35) * (t > 0.94 ? 1 - (t - 0.94) / 0.06 : 1),
      transform: `translate(${x}px, ${y + 10}px) translate(-50%, -50%) scale(${0.55 + (1 - height) * 0.55}, ${0.28 + (1 - height) * 0.2})`,
    });
  }
  return frames;
}

/** Бомба вылетает из руки диджея и падает в свою клетку. */
export default function BombThrow({
  cells,
  token,
  art,
  launchMs,
  gapMs,
  fast,
}: {
  cells: Cell[];
  token: string;
  art: string;
  launchMs: number;
  gapMs: number;
  fast: boolean;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef(cells);
  cellsRef.current = cells;

  useEffect(() => {
    const layer = layerRef.current;
    const stage = layer?.closest('[data-bomb-stage]') as HTMLElement | null;
    if (!layer || !stage) return;
    const ordered = [...cellsRef.current].sort((a, b) => a.reel - b.reel || a.row - b.row);
    let cancelled = false;
    let landed = 0;
    let origin: { x: number; y: number } | null = null;
    const timers: number[] = [];
    const anims: Animation[] = [];

    const markLanded = (target: HTMLElement | null) => {
      target?.setAttribute('data-landed', '1');
      landed += 1;
      if (landed >= ordered.length) stage.setAttribute('data-bombs-live', '1');
    };

    ordered.forEach((cell, index) => {
      const timer = window.setTimeout(() => {
        if (cancelled) return;
        const hand = stage.querySelector('[data-throw-hand]');
        const target = stage.querySelector(`[data-bomb-target="${cell.reel}-${cell.row}"]`) as HTMLElement | null;
        const node = layer.querySelector(`[data-shot="${cell.reel}-${cell.row}"]`) as HTMLElement | null;
        const shadow = layer.querySelector(`[data-shadow="${cell.reel}-${cell.row}"]`) as HTMLElement | null;
        if (!hand || !target || !node) {
          markLanded(target);
          return;
        }
        const box = layer.getBoundingClientRect();
        const cellBox = target.getBoundingClientRect();
        if (!origin) {
          const handBox = hand.getBoundingClientRect();
          origin = {
            x: handBox.left + handBox.width / 2 - box.left,
            y: handBox.top + handBox.height / 2 - box.top,
          };
        }
        const ox = origin.x;
        const oy = origin.y;
        const tx = cellBox.left + cellBox.width / 2 - box.left;
        const ty = cellBox.top + cellBox.height / 2 - box.top;
        const dist = Math.hypot(tx - ox, ty - oy);
        const arc = Math.max(42, Math.min(128, dist * 0.22));
        const duration = (fast ? 540 : 900) + dist * (fast ? 0.14 : 0.26);
        const size = Math.min(cellBox.width, cellBox.height) * 0.9;
        node.style.width = `${size}px`;
        node.style.height = `${size}px`;
        anims.push(node.animate(flightFrames(ox, oy, tx, ty, arc), { duration, easing: 'linear', fill: 'forwards' }));
        if (shadow) {
          shadow.style.width = `${size * 0.72}px`;
          shadow.style.height = `${size * 0.72}px`;
          anims.push(shadow.animate(shadowFrames(ox, oy, tx, ty), { duration, easing: 'linear', fill: 'forwards' }));
        }
        timers.push(window.setTimeout(() => {
          if (!cancelled) markLanded(target);
        }, Math.max(0, duration - 80)));
      }, launchMs + index * gapMs);
      timers.push(timer);
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      anims.forEach((anim) => anim.cancel());
      stage.querySelectorAll('[data-bomb-target]').forEach((el) => el.removeAttribute('data-landed'));
      stage.removeAttribute('data-bombs-live');
    };
  }, [token, launchMs, gapMs, fast]);

  const ordered = [...cells].sort((a, b) => a.reel - b.reel || a.row - b.row);

  return (
    <div ref={layerRef} className={styles.bombFlight} aria-hidden>
      {ordered.map((cell) => (
        <span key={`${token}-${cell.reel}-${cell.row}`}>
          <i className={styles.bombShadow} data-shadow={`${cell.reel}-${cell.row}`} />
          <img className={styles.bombShot} data-shot={`${cell.reel}-${cell.row}`} src={art} alt="" draggable={false} />
        </span>
      ))}
    </div>
  );
}

export function bombCascadeDelay(shift?: number[][]) {
  const maxShift = shift?.reduce((max, column) => Math.max(max, ...column), 0) ?? 0;
  return maxShift > 0 ? maxShift * 170 + 280 : 0;
}

export function bombThrowTiming(speed: 'slow' | 'mid' | 'fast') {
  if (speed === 'fast') return { hurlMs: 620, launchMs: 322, gapMs: 100, holdMs: 1560 };
  if (speed === 'mid') return { hurlMs: 880, launchMs: 458, gapMs: 150, holdMs: 2140 };
  return { hurlMs: 1120, launchMs: 582, gapMs: 190, holdMs: 2680 };
}
