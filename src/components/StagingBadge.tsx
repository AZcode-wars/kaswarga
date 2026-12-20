export default function StagingBadge() {
  if (process.env.VERCEL_ENV === 'production') {
    return null;
  }

  return (
    <div
      aria-label="Mode Staging"
      className="pointer-events-none fixed left-0 top-0 z-[9999] h-24 w-24 overflow-hidden print:hidden"
    >
      <div
        aria-hidden="true"
        className="absolute left-[72px] top-0 h-0 w-0 border-r-[6px] border-t-[6px] border-r-transparent border-t-red-950/80"
      />
      <div
        aria-hidden="true"
        className="absolute left-0 top-[72px] h-0 w-0 border-b-[6px] border-r-[6px] border-b-transparent border-r-red-950/80"
      />
      <div className="absolute -left-[34px] top-[20px] w-[136px] -rotate-45 border-y border-white/30 bg-gradient-to-b from-red-500 via-red-600 to-red-700 py-1 text-center text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-white shadow-[0_3px_10px_rgba(127,29,29,0.45)]">
        Mode Staging
      </div>
    </div>
  );
}
