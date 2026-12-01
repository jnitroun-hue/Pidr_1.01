'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from '@/app/slots/Slots.module.css';

type Arrow = { reel: number; row: number; dir: 1 | -1 };

/** Пластинка вылетает с пульта и режет ряд в сторону стрелки Ways. */
export default function WayThrow({
  arrows,
  token,
  fast,
}: {
  arrows: Arrow[];
  token: string;
  fast: boolean;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const arrowsRef = useRef(arrows);
  arrowsRef.current = arrows;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const layer = layerRef.current;
    const stage = document.querySelector('[data-bomb-stage]') as HTMLElement | null;
    if (!layer || !stage || !mounted) return undefined;
    let cancelled = false;
    const timers: number[] = [];
    const anims: Animation[] = [];
    const beat = fast ? 240 : 420;
    const gap = fast ? 720 : 980;

    arrowsRef.current.forEach((arrow, index) => {
      timers.push(window.setTimeout(() => {
        if (cancelled) return;
        const disc = layer.querySelector(`[data-disc="${arrow.reel}-${arrow.row}"]`) as HTMLElement | null;
        const platter = stage.querySelector('[data-platter]');
        const arrowEl = stage.querySelector(`[data-way-arrow="${arrow.reel}-${arrow.row}"]`) as HTMLElement | null;
        if (!disc || !arrowEl) return;
        const box = layer.getBoundingClientRect();
        const center = (rect: DOMRect) => ({
          x: rect.left + rect.width / 2 - box.left,
          y: rect.top + rect.height / 2 - box.top,
        });
        const platterBox = platter?.getBoundingClientRect();
        const stageBox = stage.getBoundingClientRect();
        const origin = platterBox && platterBox.width > 4
          ? center(platterBox)
          : { x: stageBox.left + 96 - box.left, y: stageBox.top + stageBox.height * 0.62 - box.top };
        const cuts = [...stage.querySelectorAll('[data-way-cut]')].flatMap((el) => {
          const [reel, row] = (el.getAttribute('data-way-cut') ?? '').split('-').map(Number);
          if (row !== arrow.row) return [];
          if (arrow.dir === 1 ? reel <= arrow.reel : reel >= arrow.reel) return [];
          return [{ el: el as HTMLElement, reel }];
        }).sort((a, b) => arrow.dir * (a.reel - b.reel));
        const points = [origin, center(arrowEl.getBoundingClientRect()), ...cuts.map((cell) => center(cell.el.getBoundingClientRect()))];
        const size = Math.min(arrowEl.getBoundingClientRect().width, arrowEl.getBoundingClientRect().height) * 0.78;
        disc.style.width = `${size}px`;
        disc.style.height = `${size}px`;
        const frames: Keyframe[] = points.map((point, step) => {
          const t = points.length <= 1 ? 1 : step / (points.length - 1);
          const lift = step === 1 ? Math.max(64, size * 0.9) : 0;
          return {
            offset: t,
            opacity: 1,
            transform: `translate(${point.x}px, ${point.y - lift}px) translate(-50%, -50%) rotate(${t * 680}deg) scale(${step === 0 ? 0.42 : 1})`,
          };
        });
        const duration = (fast ? 560 : 820) + cuts.length * (fast ? 130 : 190);
        anims.push(disc.animate(frames, { duration, easing: 'linear', fill: 'forwards' }));
        const mark = (el: HTMLElement, at: number) => {
          timers.push(window.setTimeout(() => {
            if (!cancelled) el.setAttribute('data-sliced', '1');
          }, at));
        };
        mark(arrowEl, duration * (1 / Math.max(1, points.length - 1)));
        cuts.forEach((cell, cutIndex) => mark(cell.el, duration * ((cutIndex + 2) / points.length)));
        timers.push(window.setTimeout(() => {
          if (!cancelled) disc.style.opacity = '0';
        }, duration + 80));
      }, beat + index * gap));
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      anims.forEach((anim) => anim.cancel());
      stage.querySelectorAll('[data-sliced]').forEach((el) => el.removeAttribute('data-sliced'));
    };
  }, [token, fast, mounted]);

  if (!mounted) return null;
  return createPortal(
    <div ref={layerRef} className={styles.wayFlight} aria-hidden>
      {arrows.map((arrow) => (
        <span key={`${token}-${arrow.reel}-${arrow.row}`} className={styles.wayDisc} data-disc={`${arrow.reel}-${arrow.row}`}>
          <img src="/img/slots/vinyl-nudge.jpg?v=2" alt="" draggable={false} />
        </span>
      ))}
    </div>,
    document.body,
  );
}
