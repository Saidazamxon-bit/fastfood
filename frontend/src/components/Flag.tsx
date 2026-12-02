import { useId } from 'react';
import { cn } from '../lib/format';

/**
 * Country flags as inline SVG. Emoji flags (🇺🇿) are not drawn on Windows —
 * Telegram Desktop and Chrome there show plain letters ("UZ") instead — so we never rely on them.
 */
export type FlagCode = 'UZ' | 'RU' | 'GB';

function Art({ code, uid }: { code: FlagCode; uid: string }) {
  switch (code) {
    case 'UZ':
      return (
        <>
          <rect width="30" height="20" fill="#1eb53a" />
          <rect width="30" height="13.33" fill="#fff" />
          <rect width="30" height="6.4" fill="#0099b5" />
          <rect y="6.4" width="30" height=".6" fill="#ce1126" />
          <rect y="13.33" width="30" height=".6" fill="#ce1126" />
          <circle cx="5.2" cy="3.2" r="2.1" fill="#fff" />
          <circle cx="6" cy="3.2" r="2.1" fill="#0099b5" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3, 4].slice(r === 0 ? 2 : r === 1 ? 1 : 0).map((c) => <circle key={`${r}${c}`} cx={9 + c * 1.35} cy={1.3 + r * 1.35} r=".42" fill="#fff" />)
          )}
        </>
      );
    case 'RU':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect y="6.67" width="30" height="6.67" fill="#0039a6" />
          <rect y="13.33" width="30" height="6.67" fill="#d52b1e" />
        </>
      );
    case 'GB':
      return (
        <>
          <clipPath id={uid}>
            <rect width="30" height="20" />
          </clipPath>
          <g clipPath={`url(#${uid})`}>
            <rect width="30" height="20" fill="#012169" />
            <path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
            <path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" />
            <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
            <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3.4" />
          </g>
        </>
      );
  }
}

export default function Flag({ code, className }: { code: FlagCode; className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 30 20" className={cn('h-5 w-[30px] shrink-0 overflow-hidden rounded-[4px] shadow-[0_0_0_1px_rgb(0_0_0/.08)]', className)} aria-hidden="true">
      <Art code={code} uid={`flag${uid}`} />
    </svg>
  );
}
