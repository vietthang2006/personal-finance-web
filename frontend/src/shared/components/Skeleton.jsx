export function Skeleton({ className = "h-4 w-full" }) {
  return (
    <div
      aria-hidden="true"
      className={["skeleton-shimmer rounded-[8px]", className].join(" ")}
    />
  );
}

export function SkeletonKpiCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-[16px] border border-border bg-surface-1 p-5 shadow-card"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="size-8 rounded-[10px]" />
      </div>
      <Skeleton className="mt-4 h-7 w-36" />
      <Skeleton className="mt-3 h-3 w-28" />
    </div>
  );
}

export function SkeletonTableRow({ cols = 5 }) {
  return (
    <tr aria-hidden="true" className="border-b border-border-soft">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3.5">
          <Skeleton className={i === 0 ? "h-4 w-40" : "h-4 w-20"} />
        </td>
      ))}
    </tr>
  );
}

export default Skeleton;
