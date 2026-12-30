export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="mx-auto max-w-2xl px-4 pt-8">
      <div className="h-8 w-1/2 rounded-xl bg-plum-soft" />
      <div className="mt-6 flex flex-col gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-3xl bg-white" />)}</div>
    </div>
  );
}
