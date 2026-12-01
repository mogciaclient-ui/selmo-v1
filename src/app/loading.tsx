export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[100]">
      <div className="h-1 animate-pulse bg-amber-400" />
      <span className="sr-only">ページを読み込んでいます</span>
    </div>
  );
}
