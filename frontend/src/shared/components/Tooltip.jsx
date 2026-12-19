export default function Tooltip({ content, children, position = "top" }) {
  if (!content) return children;

  const posCls =
    position === "bottom"
      ? "top-full left-1/2 mt-2 -translate-x-1/2"
      : "bottom-full left-1/2 mb-2 -translate-x-1/2";

  return (
    <span className="group/tip relative inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className={[
          "pointer-events-none absolute z-40 w-max max-w-xs rounded-[8px] border border-border-strong bg-surface-3 px-2.5 py-1.5 text-xs font-medium text-ink-primary opacity-0 shadow-shell transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100",
          posCls,
        ].join(" ")}
      >
        {content}
      </span>
    </span>
  );
}
