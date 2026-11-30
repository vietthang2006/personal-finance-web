const TINTS = {
  default: "bg-surface",
  raised: "bg-shell",
  lavender: "bg-kpi-lavender",
  violet: "bg-kpi-violet",
  mint: "bg-kpi-mint",
  peach: "bg-kpi-peach",
};

const PADDINGS = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
};

const BLOB_STYLES = {
  lavender:
    "radial-gradient(circle at 86% 92%, rgb(255 255 255 / 0.55) 0%, transparent 48%), radial-gradient(circle at 100% 65%, rgb(108 92 231 / 0.22) 0%, transparent 45%)",
  violet:
    "radial-gradient(circle at 86% 92%, rgb(255 255 255 / 0.52) 0%, transparent 48%), radial-gradient(circle at 100% 65%, rgb(122 104 242 / 0.24) 0%, transparent 45%)",
  mint:
    "radial-gradient(circle at 86% 92%, rgb(255 255 255 / 0.55) 0%, transparent 48%), radial-gradient(circle at 100% 65%, rgb(4 108 78 / 0.16) 0%, transparent 45%)",
  peach:
    "radial-gradient(circle at 86% 92%, rgb(255 255 255 / 0.55) 0%, transparent 48%), radial-gradient(circle at 100% 65%, rgb(180 83 9 / 0.16) 0%, transparent 45%)",
  default:
    "radial-gradient(circle at 90% 95%, rgb(108 92 231 / 0.08) 0%, transparent 50%)",
  raised:
    "radial-gradient(circle at 90% 95%, rgb(108 92 231 / 0.08) 0%, transparent 50%)",
};

export default function Card({
  as = "div",
  tint = "default",
  padding = "md",
  interactive = false,
  decorative = false,
  className = "",
  children,
  ...props
}) {
  const Tag = as;

  return (
    <Tag
      className={[
        "relative overflow-hidden rounded-[24px] shadow-card",
        TINTS[tint] ?? TINTS.default,
        PADDINGS[padding] ?? PADDINGS.md,
        interactive &&
          "motion-lift transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-card-hover",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {decorative && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: BLOB_STYLES[tint] ?? BLOB_STYLES.default }}
        />
      )}
      {decorative ? <div className="relative z-10 h-full">{children}</div> : children}
    </Tag>
  );
}
