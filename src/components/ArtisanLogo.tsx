interface ArtisanLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function ArtisanLogo({ variant = 'light', compact = false }: ArtisanLogoProps) {
  const name = variant === 'dark' ? 'text-white' : 'text-[#1B3147]';
  const sub = variant === 'dark' ? 'text-white/75' : 'text-[#5c6772]';
  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <svg viewBox="0 0 64 64" className={compact ? 'h-8 w-8 shrink-0' : 'h-10 w-10 sm:h-11 sm:w-11 shrink-0'} aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#1B3147" />
        <rect x="7" y="7" width="50" height="50" rx="13" fill="none" stroke="#B45309" strokeWidth="1.75" />
        <path
          fill="#F8F6F1"
          fillRule="evenodd"
          d="M18 15.5h14.2c7.4 0 12.2 3.5 12.2 9 0 3.5-2.1 6.3-5.5 7.6 4.3 1.3 7 4.4 7 8.6 0 6.1-5.2 10.3-13.2 10.3H18v-35.5zm5.4 5.1v7.6h8.2c3.3 0 5.3-1.5 5.3-3.8s-2-3.8-5.3-3.8h-8.2zm0 12.6v9.2h9.5c3.7 0 6-1.7 6-4.6s-2.3-4.6-6-4.6h-9.5z"
        />
        <rect x="18" y="52.2" width="22" height="2.4" rx="1.2" fill="#B45309" />
      </svg>
      <span className="min-w-0 leading-none text-left">
        <span className={`block font-display font-semibold tracking-tight ${compact ? 'text-base' : 'text-lg sm:text-xl'} ${name}`}>Blake</span>
        {compact ? null : (
          <span className={`mt-0.5 block text-[0.62rem] font-semibold uppercase tracking-[0.14em] ${sub}`}>Quality Plumbing</span>
        )}
      </span>
    </span>
  );
}
