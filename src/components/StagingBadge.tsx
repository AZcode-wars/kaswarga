export default function StagingBadge() {
  if (process.env.VERCEL_ENV === 'production') {
    return null;
  }

  return (
    <div
      aria-label="Mode Staging"
      className="pointer-events-none fixed right-2 top-2 z-[9999] rounded-full border border-amber-400/80 bg-amber-500/95 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm backdrop-blur-xs print:hidden"
    >
      MODE STAGING
    </div>
  );
}
