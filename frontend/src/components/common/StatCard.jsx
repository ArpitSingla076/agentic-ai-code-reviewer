export function StatCard({ label, value = '—', hint, icon: Icon, accent = 'zinc' }) {
  const accentMap = {
    zinc: 'border-zinc-800 bg-zinc-800/50 text-zinc-300',
    emerald: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
    amber: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
    red: 'border-red-500/20 bg-red-500/10 text-red-400',
  };

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-5 transition-colors hover:border-zinc-700/80">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-zinc-400">{label}</span>
        {Icon && (
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              accentMap[accent] || accentMap.zinc
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
