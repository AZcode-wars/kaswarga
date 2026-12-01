export default function LoadingScreen({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={`flex min-h-screen w-full flex-col items-center justify-center px-4 ${
        dark ? 'bg-slate-950 text-slate-200' : 'bg-slate-50 text-slate-700'
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-mark.svg"
        alt="KasWarga"
        className="h-16 w-16 object-contain"
      />
      <div
        className={`mt-5 h-1.5 w-36 overflow-hidden rounded-full ${
          dark ? 'bg-slate-800' : 'bg-slate-200'
        }`}
      >
        <div
          className={`h-full w-1/2 rounded-full animate-[loading-bar_1.1s_ease-in-out_infinite] ${
            dark ? 'bg-emerald-400' : 'bg-slate-900'
          }`}
        />
      </div>
      <p className="mt-3 text-xs font-semibold tracking-wide">Memuat...</p>
    </div>
  );
}
