import { useId } from "react";

const SIZE_MAP = {
  sm: { icon: 30, text: "text-[17px]", sub: "text-[8.5px]", gap: "gap-2" },
  md: { icon: 36, text: "text-[20px]", sub: "text-[9px]", gap: "gap-2.5" },
  lg: { icon: 44, text: "text-[24px]", sub: "text-[10px]", gap: "gap-3" },
};

/**
 * Logo thương hiệu FINP (Phong cách Monestra Brunswick Green):
 * Biểu tượng các thanh kiến trúc song song đan chéo góc 45° sắc cạnh
 * đặt trên nền tấm kính sẫm Brunswick Green có viền bắt sáng Ngọc lục bảo.
 */
export default function BrandLogo({
  size = "md",
  variant = "default", // "default" | "inverse"
  showText = true,
  showTagline = false,
  tagline = "PERSONAL FINANCE",
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const cfg = SIZE_MAP[size] ?? SIZE_MAP.md;
  const isInverse = variant === "inverse";

  const tileGradId = `finp-tile-${uid}`;
  const leftBarsId = `finp-left-${uid}`;
  const rightBarsId = `finp-right-${uid}`;

  return (
    <span className={`inline-flex items-center ${cfg.gap} select-none ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_6px_16px_rgba(12,65,55,0.48)]"
      >
        <defs>
          <linearGradient id={tileGradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#171E27" />
            <stop offset="55%" stopColor="#11161D" />
            <stop offset="100%" stopColor="#0A0D12" />
          </linearGradient>

          <linearGradient id={leftBarsId} x1="12" y1="13" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2EE6A6" />
            <stop offset="100%" stopColor="#22C3E6" />
          </linearGradient>

          <linearGradient id={rightBarsId} x1="52" y1="13" x2="18" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EAF0F6" />
            <stop offset="100%" stopColor="#22C3E6" />
          </linearGradient>
        </defs>

        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill={`url(#${tileGradId})`}
          stroke="#2EE6A6"
          strokeOpacity="0.38"
          strokeWidth="1.5"
        />

        {/* 3 cánh chéo bên phải hướng xuống */}
        <polygon points="52,14 52,20.4 23.4,49 17,49" fill={`url(#${rightBarsId})`} opacity="0.92" />
        <polygon points="52,23.6 52,30 33,49 26.6,49" fill={`url(#${rightBarsId})`} opacity="0.76" />
        <polygon points="52,33.2 52,39.6 42.6,49 36.2,49" fill={`url(#${rightBarsId})`} opacity="0.6" />

        {/* 3 thanh kiến trúc chính đè chéo từ trái qua phải (Monestra motif) */}
        <polygon points="12,14 12,20.4 40.6,49 47,49" fill={`url(#${leftBarsId})`} />
        <polygon points="12,23.6 12,30 31,49 37.4,49" fill={`url(#${leftBarsId})`} />
        <polygon points="12,33.2 12,39.6 21.4,49 27.8,49" fill={`url(#${leftBarsId})`} />
      </svg>

      {showText && (
        <span className="flex flex-col leading-none">
          <span
            className={[
              "font-display font-bold tracking-[0.06em]",
              cfg.text,
              isInverse ? "text-white" : "text-ink-primary",
            ].join(" ")}
          >
            FIN
            <span
              className={
                isInverse
                  ? "text-[#2EE6A6]"
                  : "text-aurora-gradient"
              }
            >
              P
            </span>
          </span>
          {showTagline && (
            <span
              className={[
                "mt-1 font-sans font-semibold tracking-[0.18em] uppercase",
                cfg.sub,
                isInverse ? "text-white/75" : "text-ink-muted",
              ].join(" ")}
            >
              {tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
