import { Link } from 'react-router-dom';
import { cn } from '../lib/format';

/**
 * Appetit wordmark: red rounded "appetit" with the white dot over the "i",
 * optional "CHEESESTEAK & BURGERS" tagline. Rendered as text (Fredoka) so it stays sharp at any size.
 */
export function Wordmark({ className, tagline = false, taglineClass, dotClass = 'bg-white' }: { className?: string; tagline?: boolean; taglineClass?: string; dotClass?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 flex-col items-center leading-none', className)}>
      <span className="whitespace-nowrap font-brand font-semibold tracking-[-0.01em] text-brand-600" aria-hidden="true">
        appet
        <span className="relative inline-block">
          ı<span className={cn('absolute left-1/2 top-[0.1em] h-[0.19em] w-[0.19em] -translate-x-1/2 rounded-full', dotClass)} />
        </span>
        t
      </span>
      {tagline && (
        <span className={cn('mt-[0.35em] whitespace-nowrap text-[0.19em] font-semibold tracking-[0.02em] text-white', taglineClass)} aria-hidden="true">
          CHEESESTEAK &amp; BURGERS
        </span>
      )}
      <span className="sr-only">Appetit — Cheesesteak &amp; Burgers</span>
    </span>
  );
}

export function BrandLink({ className, tagline = true, onLight = false }: { className?: string; tagline?: boolean; onLight?: boolean }) {
  return (
    <Link to="/" aria-label="Appetit — bosh sahifa" className={cn('inline-flex shrink-0', className)}>
      <Wordmark tagline={tagline} dotClass={onLight ? 'bg-ink' : 'bg-white'} taglineClass={onLight ? 'text-ink' : undefined} />
    </Link>
  );
}
