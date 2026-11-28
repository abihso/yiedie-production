export function LiveBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span aria-label={`${count} new updates`} className="mobile-live-badge">
      {count > 99 ? "99+" : count}
    </span>
  );
}
