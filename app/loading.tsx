export default function Loading() {
  return (
    <main className="route-state" role="status" aria-live="polite">
      <span className="loading-mark" aria-hidden="true" />
      <p>در حال بارگذاری پنل…</p>
    </main>
  );
}
