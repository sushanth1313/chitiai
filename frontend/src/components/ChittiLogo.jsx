export default function ChittiLogo({ size = 36, hero = false }) {
  if (hero) {
    return (
      <div className="relative flex items-center justify-center mb-5 select-none">
        {/* Subtle orbital ring */}
        <div className="absolute w-36 h-16 rounded-full border border-indigo-300/40 dark:border-indigo-500/30 -rotate-12 pointer-events-none" />
        <div className="absolute w-28 h-28 rounded-full bg-indigo-400/20 dark:bg-indigo-500/20 blur-2xl pointer-events-none" />
        {/* Floating decorative mini sparkles */}
        <span className="absolute -left-10 top-6 text-indigo-400/70 text-xs">✦</span>
        <span className="absolute -right-9 -top-1 text-indigo-400/60 text-[10px]">✦</span>

        {/* 3D Frosted Squircle Emblem matching reference UI */}
        <div className="relative w-20 h-20 rounded-[24px] bg-gradient-to-br from-white via-[#F5F3FF] to-[#E6E0FF] dark:from-[#22243E] dark:via-[#1C1E35] dark:to-[#16182B] shadow-[0_18px_40px_rgba(91,77,245,0.20),inset_0_2px_4px_rgba(255,255,255,0.9)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.45)] border border-white/80 dark:border-indigo-400/20 flex items-center justify-center">
          <svg
            width="46"
            height="46"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="chittiHeroStar" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#818CF8" />
                <stop offset="50%" stopColor="#5B4DF5" />
                <stop offset="100%" stopColor="#4338CA" />
              </linearGradient>
            </defs>
            <path
              d="M32 6C34.2 21.5 42.5 29.8 58 32C42.5 34.2 34.2 42.5 32 58C29.8 42.5 21.5 34.2 6 32C21.5 29.8 29.8 21.5 32 6Z"
              fill="url(#chittiHeroStar)"
            />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-white to-[#ECE8FF] dark:from-[#232542] dark:to-[#1A1C33] shadow-sm border border-indigo-100/80 dark:border-indigo-500/20 shrink-0"
    >
      <svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="chittiStarSmall" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B80FF" />
            <stop offset="50%" stopColor="#5B4DF5" />
            <stop offset="100%" stopColor="#4338CA" />
          </linearGradient>
        </defs>
        <path
          d="M32 6C34.2 21.5 42.5 29.8 58 32C42.5 34.2 34.2 42.5 32 58C29.8 42.5 21.5 34.2 6 32C21.5 29.8 29.8 21.5 32 6Z"
          fill="url(#chittiStarSmall)"
        />
        <circle cx="49" cy="15" r="2.6" fill="#A5B4FC" />
      </svg>
    </div>
  );
}
