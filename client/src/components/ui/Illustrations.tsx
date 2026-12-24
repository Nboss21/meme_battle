export function BrandWordmark() {
  return (
    <span className="inline-flex items-center gap-sm select-none">
      <span className="inline-flex items-center gap-xs">
        <span className="nb-shadow-sm inline-block bg-primary text-on-primary border-2 border-ink rounded-sm px-sm py-xs font-display text-headline-md leading-none uppercase -rotate-2 max-sm:text-label-md">
          MEME
        </span>
        <span className="relative inline-block bg-ink text-on-ink border-2 border-ink rounded px-sm py-xs font-display text-headline-md leading-none uppercase rotate-1 max-sm:text-label-md">
          BATTLE
          <svg
            className="absolute -bottom-2 left-3 w-3 h-2.5 text-ink"
            viewBox="0 0 12 10"
            fill="currentColor"
            aria-hidden="true"
          >
            <polygon points="0,0 12,0 3,10" />
          </svg>
        </span>
      </span>
      <svg
        className="w-6 h-6 shrink-0 hidden sm:block"
        viewBox="0 0 24 24"
        fill="#FFDA24"
        stroke="#191919"
        strokeWidth="2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    </span>
  );
}

export function ChompMic({ className = 'w-16 h-16 shrink-0' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <rect x="16" y="62" width="18" height="10" rx="5" fill="#54BCFF" stroke="#191919" strokeWidth="3" />
      <rect x="42" y="62" width="18" height="10" rx="5" fill="#54BCFF" stroke="#191919" strokeWidth="3" />
      <path d="M16 40 C6 34 6 26 12 22" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <path d="M58 42 C68 42 70 32 66 26" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <line x1="66" y1="26" x2="62" y2="16" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="61" cy="13" r="5.5" fill="#FF91AE" stroke="#191919" strokeWidth="2.5" />
      <rect x="16" y="16" width="44" height="46" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <path d="M24 32 Q29 26 34 32" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M42 32 Q47 26 52 32" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M24 40 Q38 56 52 40 Z" fill="#191919" />
      <rect x="29" y="40" width="5" height="4.5" fill="#FFFFFF" />
      <rect x="36" y="40" width="5" height="4.5" fill="#FFFFFF" />
      <rect x="43" y="40" width="4" height="4" fill="#FFFFFF" />
    </svg>
  );
}

export function ChompBoxer() {
  return (
    <div className="relative w-44 h-28 flex items-center justify-center" aria-hidden="true">
      <svg className="w-12 h-14 absolute left-0 top-3" viewBox="0 0 48 56" fill="none">
        <path d="M8 18 L18 21" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <path d="M4 28 L16 28" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <path d="M9 38 L19 35" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <polygon points="28,4 30.5,9.5 36.5,10 32,14 33.5,20 28,17 22.5,20 24,14 19.5,10 25.5,9.5" fill="#FFDA24" stroke="#191919" strokeWidth="2" />
      </svg>
      <svg className="w-12 h-14 absolute right-0 top-3" viewBox="0 0 48 56" fill="none">
        <path d="M40 18 L30 21" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 28 L32 28" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <path d="M39 38 L29 35" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <polygon points="20,4 22.5,9.5 28.5,10 24,14 25.5,20 20,17 14.5,20 16,14 11.5,10 17.5,9.5" fill="#54BCFF" stroke="#191919" strokeWidth="2" />
      </svg>
      <svg className="w-32 h-28 relative z-10" viewBox="0 0 128 112" fill="none">
        <polygon points="64,2 66.5,7.5 72.5,8 68,12 69.5,18 64,15 58.5,18 60,12 55.5,8 61.5,7.5" fill="#FF91AE" stroke="#191919" strokeWidth="2" />
        <rect x="38" y="92" width="22" height="12" rx="6" fill="#54BCFF" stroke="#191919" strokeWidth="3" />
        <rect x="68" y="92" width="22" height="12" rx="6" fill="#54BCFF" stroke="#191919" strokeWidth="3" />
        <rect x="36" y="28" width="56" height="64" rx="12" fill="#FFDA24" stroke="#191919" strokeWidth="3.5" />
        <path d="M46 44 L58 47" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <path d="M82 44 L70 47" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
        <circle cx="52" cy="52" r="4.5" fill="#191919" />
        <circle cx="76" cy="52" r="4.5" fill="#191919" />
        <circle cx="53.5" cy="50.5" r="1.5" fill="#FFFFFF" />
        <circle cx="77.5" cy="50.5" r="1.5" fill="#FFFFFF" />
        <path d="M46 65 Q64 81 82 65 Z" fill="#191919" />
        <rect x="53" y="65" width="6" height="5" fill="#FFFFFF" />
        <rect x="61" y="65" width="6" height="5" fill="#FFFFFF" />
        <rect x="69" y="65" width="6" height="5" fill="#FFFFFF" />
        <g transform="rotate(-12 24 68)">
          <rect x="20" y="76" width="16" height="10" rx="3" fill="#FFFFFF" stroke="#191919" strokeWidth="3" />
          <path d="M10 56 C10 44, 38 44, 38 58 L38 74 C38 77, 14 77, 14 74 Z" fill="#FF5945" stroke="#191919" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M30 58 C36 58, 39 63, 36 69" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
        <g transform="rotate(12 104 68)">
          <rect x="92" y="76" width="16" height="10" rx="3" fill="#FFFFFF" stroke="#191919" strokeWidth="3" />
          <path d="M90 58 C90 44, 118 44, 118 56 L114 74 C114 77, 90 77, 90 74 Z" fill="#FF5945" stroke="#191919" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M98 58 C92 58, 89 63, 92 69" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    </div>
  );
}

export function ChompTrash() {
  return (
    <svg className="w-28 h-24 shrink-0" viewBox="0 0 112 96" fill="none" aria-hidden="true">
      <rect x="20" y="78" width="18" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="44" y="78" width="18" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="18" y="20" width="46" height="58" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <path d="M26 35 L35 32" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M56 35 L47 32" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="32" cy="42" r="4" fill="#FFFFFF" stroke="#191919" strokeWidth="2.2" />
      <circle cx="50" cy="42" r="4" fill="#FFFFFF" stroke="#191919" strokeWidth="2.2" />
      <circle cx="33" cy="42" r="1.8" fill="#191919" />
      <circle cx="51" cy="42" r="1.8" fill="#191919" />
      <path d="M31 57 Q36 53 41 57 Q46 61 51 57" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M64 52 C70 52 72 54 74 56" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <rect x="70" y="42" width="28" height="36" rx="4" fill="#F0EDDF" stroke="#191919" strokeWidth="3" />
      <rect x="66" y="36" width="36" height="7" rx="3" fill="#FF5945" stroke="#191919" strokeWidth="2.5" />
      <rect x="79" y="31" width="10" height="5" rx="2" fill="#FF5945" stroke="#191919" strokeWidth="2.5" />
      <line x1="79" y1="50" x2="79" y2="70" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="89" y1="50" x2="89" y2="70" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function ChompCelebrate() {
  return (
    <svg className="w-64 h-28 overflow-visible" viewBox="0 0 256 112" fill="none" aria-hidden="true">
      <rect x="22" y="18" width="10" height="6" rx="1.5" transform="rotate(-24 22 18)" fill="#FF5945" stroke="#191919" strokeWidth="2" />
      <circle cx="46" cy="74" r="5" fill="#54BCFF" stroke="#191919" strokeWidth="2" />
      <polygon points="16,56 26,52 22,64" fill="#FF91AE" stroke="#191919" strokeWidth="2" strokeLinejoin="round" />
      <rect x="220" y="22" width="10" height="6" rx="1.5" transform="rotate(28 220 22)" fill="#54BCFF" stroke="#191919" strokeWidth="2" />
      <circle cx="206" cy="76" r="5" fill="#FF91AE" stroke="#191919" strokeWidth="2" />
      <polygon points="234,54 244,60 232,64" fill="#FFDA24" stroke="#191919" strokeWidth="2" strokeLinejoin="round" />
      <g transform="rotate(-6 128 56)">
        <polygon points="128,4 143,25 169,14 166,40 192,48 171,66 184,90 156,86 144,108 128,89 112,108 100,86 72,90 85,66 64,48 90,40 87,14 113,25" fill="#FFDA24" stroke="#191919" strokeWidth="3" strokeLinejoin="round" />
      </g>
      <g transform="translate(88, 18)">
        <path d="M16 42 C4 34, 4 18, 12 10" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="12" cy="9" r="5" fill="#FFDA24" stroke="#191919" strokeWidth="2.5" />
        <path d="M64 42 C76 34, 76 18, 68 10" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="68" cy="9" r="5" fill="#FFDA24" stroke="#191919" strokeWidth="2.5" />
        <rect x="20" y="64" width="16" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
        <rect x="44" y="64" width="16" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
        <rect x="18" y="20" width="44" height="45" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
        <path d="M27 35 Q31.5 29 36 35" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M44 35 Q48.5 29 53 35" stroke="#191919" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M27 43 Q40 58 53 43 Z" fill="#191919" />
        <rect x="33" y="43" width="5" height="4" fill="#FFFFFF" />
        <rect x="42" y="43" width="5" height="4" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function ChompEmptySpeech() {
  return (
    <svg className="w-32 h-24 shrink-0" viewBox="0 0 128 96" fill="none" aria-hidden="true">
      <rect x="20" y="76" width="16" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="42" y="76" width="16" height="9" rx="4.5" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="18" y="24" width="42" height="52" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <circle cx="31" cy="43" r="3.5" fill="#191919" />
      <circle cx="47" cy="43" r="3.5" fill="#191919" />
      <line x1="33" y1="57" x2="45" y2="57" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <path d="M60 52 C68 50 72 46 74 42" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <rect x="68" y="10" width="52" height="36" rx="10" fill="#FFFFFF" stroke="#191919" strokeWidth="3" />
      <polygon points="78,46 88,46 74,56" fill="#FFFFFF" stroke="#191919" strokeWidth="3" strokeLinejoin="round" />
      <line x1="79" y1="46" x2="87" y2="46" stroke="#FFFFFF" strokeWidth="4" />
    </svg>
  );
}

export function TrophyHero() {
  return (
    <svg className="w-28 h-24 shrink-0" viewBox="0 0 112 96" fill="none" aria-hidden="true">
      <line x1="22" y1="84" x2="90" y2="84" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <rect x="36" y="72" width="40" height="12" rx="3" fill="#191919" />
      <rect x="44" y="64" width="24" height="8" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <path d="M34 24 H20 C16 24 14 38 24 44 L34 46" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M78 24 H92 C96 24 98 38 88 44 L78 46" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M34 18 H78 V40 C78 54 68 64 56 64 C44 64 34 54 34 40 Z" fill="#FFDA24" stroke="#191919" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M42 24 V40 C42 46 45 51 49 54" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <polygon points="88,8 90,13 95,14 91,17 92,22 88,19 84,22 85,17 81,14 86,13" fill="#FFDA24" stroke="#191919" strokeWidth="2" />
    </svg>
  );
}

export function ChompNetworkError() {
  return (
    <svg className="w-28 h-24 shrink-0" viewBox="0 0 112 96" fill="none" aria-hidden="true">
      <rect x="18" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="40" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="16" y="24" width="42" height="52" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <path d="M27 38 L35 44 M35 38 L27 44" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M41 38 L49 44 M49 38 L41 44" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M30 58 Q37 52 44 58" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M58 52 C68 52 72 62 78 62" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <rect x="76" y="56" width="10" height="12" rx="2" fill="#FF5945" stroke="#191919" strokeWidth="2.5" />
      <line x1="86" y1="59" x2="91" y2="59" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="86" y1="65" x2="91" y2="65" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M96 46 L102 42 M98 54 L105 54 M96 62 L102 66" stroke="#FF5945" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function ChompClock() {
  return (
    <svg className="w-28 h-24 shrink-0" viewBox="0 0 112 96" fill="none" aria-hidden="true">
      <rect x="18" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="40" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="16" y="24" width="42" height="52" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <circle cx="29" cy="43" r="3.5" fill="#191919" />
      <circle cx="45" cy="43" r="3.5" fill="#191919" />
      <circle cx="37" cy="56" r="3.5" fill="#191919" />
      <path d="M58 50 L68 50" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <circle cx="84" cy="48" r="16" fill="#FFFFFF" stroke="#191919" strokeWidth="3" />
      <path d="M84 38 V48 L91 52" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChompStop() {
  return (
    <svg className="w-28 h-24 shrink-0" viewBox="0 0 112 96" fill="none" aria-hidden="true">
      <rect x="14" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="36" y="76" width="16" height="8" rx="4" fill="#54BCFF" stroke="#191919" strokeWidth="2.5" />
      <rect x="12" y="24" width="42" height="52" rx="10" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
      <path d="M22 36 L30 39 M44 36 L36 39" stroke="#191919" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="26" cy="44" r="3" fill="#191919" />
      <circle cx="40" cy="44" r="3" fill="#191919" />
      <path d="M26 57 H40" stroke="#191919" strokeWidth="3" strokeLinecap="round" />
      <line x1="84" y1="54" x2="84" y2="84" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
      <polygon points="75,20 93,20 102,29 102,47 93,56 75,56 66,47 66,29" fill="#FF5945" stroke="#191919" strokeWidth="3" strokeLinejoin="round" />
      <line x1="74" y1="38" x2="94" y2="38" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
