import { cn } from '../lib/format';
import type { Lang } from '../lib/prefs';

/**
 * Country flags for the language picker. Artwork from flag-icons
 * (https://github.com/lipis/flag-icons, MIT), inlined so they render the same
 * on every OS — emoji flags show up as plain "UZ" letters on Windows.
 */

// one five-point star of radius 6 around (0,0)
const STAR = 'M0-6 1.4-1.9 5.7-1.9 2.3.7 3.5 4.9 0 2.4-3.5 4.9-2.3.7-5.7-1.9-1.4-1.9z';
// the 12 stars of the Uzbek flag, rows of 3 / 4 / 5 (flag-icons layout)
const UZ_STARS: [number, number][] = [
  ...[0, 24, 48].map((x) => [x, -48] as [number, number]),
  ...[-24, 0, 24, 48].map((x) => [x, -24] as [number, number]),
  ...[-48, -24, 0, 24, 48].map((x) => [x, 0] as [number, number]),
];

function Uz() {
  return (
    <>
      <path fill="#1eb53a" d="M0 320h640v160H0z" />
      <path fill="#0099b5" d="M0 0h640v160H0z" />
      <path fill="#ce1126" d="M0 153.6h640v172.8H0z" />
      <path fill="#fff" d="M0 163.2h640v153.6H0z" />
      <circle cx="134.4" cy="76.8" r="57.6" fill="#fff" />
      <circle cx="153.6" cy="76.8" r="57.6" fill="#0099b5" />
      <g fill="#fff" transform="translate(261.1 122.9) scale(1.92)">
        {UZ_STARS.map(([x, y]) => (
          <path key={`${x}${y}`} d={STAR} transform={`translate(${x} ${y})`} />
        ))}
      </g>
    </>
  );
}

function Ru() {
  return (
    <>
      <path fill="#fff" d="M0 0h640v160H0z" />
      <path fill="#0039a6" d="M0 160h640v160H0z" />
      <path fill="#d52b1e" d="M0 320h640v160H0z" />
    </>
  );
}

function Gb() {
  return (
    <>
      <path fill="#012169" d="M0 0h640v480H0z" />
      <path fill="#FFF" d="m75 0 244 181L562 0h78v62L400 241l240 178v61h-80L320 301 81 480H0v-60l239-178L0 64V0z" />
      <path fill="#C8102E" d="m424 281 216 159v40L369 281zm-184 20 6 35L54 480H0zM640 0v3L391 191l2-44L590 0zM0 0l239 176h-60L0 42z" />
      <path fill="#FFF" d="M241 0v480h160V0zM0 160v160h640V160z" />
      <path fill="#C8102E" d="M0 193v96h640v-96zM273 0v480h96V0z" />
    </>
  );
}

const FLAGS: Record<Lang, () => JSX.Element> = { uz: Uz, ru: Ru, en: Gb };

/** `round`: circular badge (lists, chips); otherwise a 4:3 rectangle with soft corners */
export default function Flag({ lang, size = 24, round = false, className }: { lang: Lang; size?: number; round?: boolean; className?: string }) {
  const F = FLAGS[lang];
  const w = round ? size : Math.round((size * 4) / 3);
  return (
    <svg
      viewBox={round ? '80 0 480 480' : '0 0 640 480'}
      width={w}
      height={size}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={cn('shrink-0 overflow-hidden shadow-[0_0_0_1px_rgba(0,0,0,.08)]', round ? 'rounded-full' : 'rounded-[4px]', className)}
    >
      <F />
    </svg>
  );
}
