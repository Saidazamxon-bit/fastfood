import { useEffect, useState } from 'react';
import { Wordmark } from '../components/Brand';

const KEY = 'ff_splash_shown';

/** True once per app launch (session) — the splash never shows on every navigation */
export function shouldShowSplash(): boolean {
  try {
    if (window.location.pathname.startsWith('/admin')) return false;
    return !sessionStorage.getItem(KEY);
  } catch {
    return false;
  }
}

/**
 * Brand splash: the "a" mark pops in, then the APPETIT wordmark and tagline rise,
 * then the whole screen fades away. ~1.5s total; instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t1 = setTimeout(() => setLeaving(true), reduced ? 300 : 1250);
    const t2 = setTimeout(onDone, reduced ? 400 : 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[3000] flex flex-col items-center justify-center bg-brand-600 transition-opacity duration-300 ${leaving ? 'opacity-0' : 'opacity-100'}`}
      aria-hidden="true"
    >
      <div className="animate-[splash-mark_.55s_cubic-bezier(.2,.9,.3,1.25)_both] grid h-[92px] w-[92px] place-items-center rounded-[28px] bg-white shadow-[0_20px_50px_-15px_rgba(0,0,0,.45)]">
        <span className="font-brand text-[72px] font-semibold leading-none text-brand-600" style={{ marginTop: -10 }}>a</span>
      </div>
      <div className="mt-6 animate-[splash-word_.5s_ease-out_.35s_both]">
        <Wordmark tagline className="text-[52px] [&_.text-brand-600]:text-white" dotClass="bg-night" />
      </div>
    </div>
  );
}
