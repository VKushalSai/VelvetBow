// Shown instantly while the next page loads, so taps always feel answered.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="min-h-dvh bg-cream">
      <div className="h-16 border-b border-line bg-white" />
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <div className="h-9 w-2/3 rounded-xl bg-plum-soft" />
        <div className="mt-4 h-4 w-1/2 rounded-lg bg-plum-soft" />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="aspect-[4/5] rounded-3xl bg-plum-soft" />)}
        </div>
      </div>
    </div>
  );
}
