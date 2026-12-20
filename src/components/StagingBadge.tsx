export default function StagingBadge() {
  if (process.env.VERCEL_ENV === 'production') {
    return null;
  }

  return (
    <div
      aria-label="Mode Staging"
      className="pointer-events-none fixed left-1/2 top-0.5 z-[9999] -translate-x-1/2 rounded-full border border-amber-400/80 bg-amber-500/95 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm backdrop-blur-xs md:left-auto md:right-2 md:top-2 md:translate-x-0 print:hidden"
    >
      MODE STAGING
    </div>
  );
}
