import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-display text-[40px] text-plum">We couldn&apos;t find that</p>
      <p className="text-muted">The link may be mistyped, or the page has moved.</p>
      <Link href="/" className="btn btn-primary">Back to the hampers</Link>
    </main>
  );
}
