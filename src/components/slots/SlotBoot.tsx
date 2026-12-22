'use client';

import { slotChrome } from '@/lib/slots/art';
import { GoldenLoading } from './GoldenShow';
import styles from './SlotBoot.module.css';

export function loadAsset(url: string): Promise<void> {
  const path = url.split('?')[0];
  if (/\.(wav|mp3|ogg)$/i.test(path)) {
    return fetch(url).then(() => undefined, () => undefined);
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = url;
  });
}

type Props = { gameId: string; progress: number; note: string };

export default function SlotBoot({ gameId, progress, note }: Props) {
  const chrome = slotChrome(gameId);
  if (!chrome) return null;
  const width = Math.max(0, Math.min(100, progress));
  if (gameId === 'golden-must') return <GoldenLoading poster={chrome.load} progress={width} note={note} />;
  return (
    <main className={styles.boot}>
      <img className={styles.art} src={chrome.load} alt="" />
      <div className={styles.foot}>
        <div className={styles.track}>
          <div className={styles.fill} style={{ width: `${width}%`, backgroundImage: `url(${chrome.fill})` }} />
          <img src={chrome.bar} alt="" />
        </div>
        <p>{note}</p>
      </div>
    </main>
  );
}
