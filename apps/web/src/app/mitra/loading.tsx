export default function MitraLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4" role="status" aria-label="Memuat">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-navy/20 border-t-brand-evergreen" />
      <p className="text-sm font-medium text-brand-navy/70">Memuat data…</p>
    </div>
  )
}
