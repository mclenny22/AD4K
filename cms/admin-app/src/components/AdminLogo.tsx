import { useEffect, useRef } from 'react';

interface LottieAnimation { goToAndPlay(frame: number, isFrame: boolean): void; goToAndStop(frame: number, isFrame: boolean): void; destroy(): void }
declare global {
  interface Window { lottie?: { loadAnimation(options: Record<string, unknown>): LottieAnimation } }
}

// The website's local Lottie player, loaded once on first use (outside Vite's bundle).
let player: Promise<void> | null = null;
function loadPlayer(): Promise<void> {
  if (window.lottie) return Promise.resolve();
  player ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/assets/lottie-light-5.13.0.min.js';
    script.onload = () => resolve();
    script.onerror = () => { player = null; reject(new Error('Lottie player unavailable')); };
    document.head.append(script);
  });
  return player;
}

/**
 * The studio logo animation (/assets/ad4k-1.json via the site's local Lottie
 * player): plays once on load and on each non-touch hover of `hoverTarget`,
 * and stays on its opening frame for reduced motion.
 */
export function AdminLogo({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let animation: LottieAnimation | null = null;
    let cancelled = false;
    const hoverTarget = container.closest('a') ?? container;
    const onEnter = (event: PointerEvent) => { if (event.pointerType !== 'touch' && !reduced.matches) animation?.goToAndPlay(0, true); };
    const onReduce = () => { if (reduced.matches) animation?.goToAndStop(0, true); };
    const start = () => {
      if (cancelled || animation || !window.lottie) return;
      animation = window.lottie.loadAnimation({
        container, renderer: 'svg', path: '/assets/ad4k-1.json', loop: false,
        autoplay: !reduced.matches, rendererSettings: { preserveAspectRatio: 'xMinYMid meet' },
      });
    };
    loadPlayer().then(start, () => {});
    hoverTarget.addEventListener('pointerenter', onEnter as EventListener);
    reduced.addEventListener('change', onReduce);
    return () => {
      cancelled = true;
      hoverTarget.removeEventListener('pointerenter', onEnter as EventListener);
      reduced.removeEventListener('change', onReduce);
      animation?.destroy();
    };
  }, []);
  return <span ref={ref} className={className} aria-hidden="true" />;
}
