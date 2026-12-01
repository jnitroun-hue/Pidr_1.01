'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from '@/app/slots/Slots.module.css';

type Cell = { reel: number; row: number };

/** Доля кадра, в которой бомба срывается с руки. Совпадает с deckPresent. */
const RELEASE = 0.5;

function along(t: number) {
  if (t < 0.22) return (t / 0.22) * 0.16;
  return 0.16 + ((t - 0.22) / 0.78) ** 1.7 * 0.84;
}

function flightFrames(ox: number, oy: number, tx: number, ty: number, arc: number): Keyframe[] {
  const steps = 32;
  const frames: Keyframe[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const travel = Math.min(1, along(t));
    const lift = Math.sin(travel * Math.PI) * arc;
    const x = ox + (tx - ox) * travel;
    const y = oy + (ty - oy) * travel - lift;
    const fade = t > 0.93 ? 1 - (t - 0.93) / 0.07 : 1;
    const scale = 0.46 + travel * 0.28 + Math.sin(travel * Math.PI) * 0.34;
    frames.push({
      offset: t,
      opacity: fade,
      transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${-18 + travel * 640}deg) scale(${scale})`,
    });
  }
  frames[frames.length - 1] = {
    offset: 1,
    opacity: 0,
    transform: `translate(${tx}px, ${ty}px) translate(-50%, -50%) rotate(28deg) scale(0.86)`,
  };
  return frames;
}

function shadowFrames(ox: number, oy: number, tx: number, ty: number): Keyframe[] {
  const steps = 32;
  const frames: Keyframe[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const travel = Math.min(1, along(t));
    const x = ox + (tx - ox) * travel;
    const y = oy + (ty - oy) * travel;
    const height = Math.sin(travel * Math.PI);
    const fade = t > 0.93 ? 1 - (t - 0.93) / 0.07 : 1;
    frames.push({
      offset: t,
      opacity: (0.22 + (1 - height) * 0.5) * fade,
      transform: `translate(${x}px, ${y + 14}px) translate(-50%, -50%) scale(${0.42 + (1 - height) * 0.7}, ${0.22 + (1 - height) * 0.24})`,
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const layer = layerRef.current;
    const stage = document.querySelector('[data-bomb-stage]') as HTMLElement | null;
    if (!layer || !stage) return;
    const ordered = [...cellsRef.current].sort((a, b) => a.reel - b.reel || a.row - b.row);
    let cancelled = false;
    let landed = 0;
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
        const handBox = hand.getBoundingClientRect();
        const stageBox = stage.getBoundingClientRect();
        const handOk = handBox.width > 8 && handBox.height > 8;
        const ox = handOk
          ? handBox.left + handBox.width / 2 - box.left
          : stageBox.left + Math.min(120, stageBox.width * 0.16) - box.left;
        const oy = handOk
          ? handBox.top + handBox.height / 2 - box.top
          : stageBox.top + stageBox.height * 0.46 - box.top;
        const tx = cellBox.left + cellBox.width / 2 - box.left;
        const ty = cellBox.top + cellBox.height / 2 - box.top;
        const dist = Math.hypot(tx - ox, ty - oy);
        const arc = Math.max(128, Math.min(280, dist * 0.48));
        const duration = (fast ? 680 : 980) + dist * (fast ? 0.12 : 0.2);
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
  }, [token, launchMs, gapMs, fast, mounted]);

  const ordered = [...cells].sort((a, b) => a.reel - b.reel || a.row - b.row);
  if (!mounted) return null;

  return createPortal(
    <div ref={layerRef} className={styles.bombFlight} aria-hidden>
      {ordered.map((cell) => (
        <span key={`${token}-${cell.reel}-${cell.row}`}>
          <i className={styles.bombShadow} data-shadow={`${cell.reel}-${cell.row}`} />
          <span className={styles.bombShot} data-shot={`${cell.reel}-${cell.row}`}>
            <img src={art} alt="" draggable={false} />
          </span>
        </span>
      ))}
    </div>,
    document.body,
  );
}

export function bombCascadeDelay(shift?: number[][]) {
  const maxShift = shift?.reduce((max, column) => Math.max(max, ...column), 0) ?? 0;
  return maxShift > 0 ? maxShift * 170 + 280 : 0;
}

export function bombThrowTiming(speed: 'slow' | 'mid' | 'fast') {
  const beatMs = speed === 'fast' ? 280 : speed === 'mid' ? 460 : 640;
  const hurlMs = speed === 'fast' ? 820 : speed === 'mid' ? 1120 : 1380;
  const flightMs = speed === 'fast' ? 860 : speed === 'mid' ? 1120 : 1340;
  const launchMs = beatMs + Math.round(hurlMs * RELEASE);
  return { beatMs, hurlMs, launchMs, gapMs: hurlMs, holdMs: launchMs + flightMs + 480 };
}
