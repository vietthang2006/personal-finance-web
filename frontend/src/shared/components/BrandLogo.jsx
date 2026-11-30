import { useId } from "react";

const SIZE_MAP = {
  sm: { icon: 30, text: "text-[16px]", sub: "text-[9px]", gap: "gap-2" },
  md: { icon: 36, text: "text-[19px]", sub: "text-[9.5px]", gap: "gap-2.5" },
  lg: { icon: 44, text: "text-[23px]", sub: "text-[10.5px]", gap: "gap-3" },
};

/**
 * Logo thương hiệu FINP:
 * Biểu tượng lục giác bo tròn + 4 cột biểu đồ tăng trưởng + mũi tên cong vút lên,
 * tối ưu màu sáng rực rỡ tương phản tốt trên cả Light Mode, Dark Mode và nền gradient.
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

  const hexGradId = `finp-hex-${uid}`;
  const arrowGradId = `finp-arrow-${uid}`;
  const clipId = `finp-clip-${uid}`;

  return (
    <span className={`inline-flex items-center ${cfg.gap} select-none ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(124,104,242,0.32)]"
      >
        <defs>
          <linearGradient id={hexGradId} x1="12" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            {isInverse ? (
              <>
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#E0E7FF" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#A78BFA" />
                <stop offset="52%" stopColor="#7C69FF" />
                <stop offset="100%" stopColor="#5B49D6" />
              </>
            )}
          </linearGradient>

          <linearGradient id={arrowGradId} x1="5" y1="36" x2="52" y2="22" gradientUnits="userSpaceOnUse">
            {isInverse ? (
              <>
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#F5F3FF" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#818CF8" />
                <stop offset="100%" stopColor="#C084FC" />
              </>
            )}
          </linearGradient>

          {/* Clip 4 cột biểu đồ khớp gọn lòng trong lục giác */}
          <clipPath id={clipId}>
            <polygon points="35,12 50.8,21.2 50.8,41.8 35,51 19.2,41.8 19.2,21.2" />
          </clipPath>
        </defs>

        {/* Khung lục giác bo góc (mở khe thoáng bên trái để mũi tên vút qua) */}
        <path
          d="M 15 41.2 L 15 42.4 Q 15 45 17.3 46.3 L 32.7 55.2 Q 35 56.5 37.3 55.2 L 52.7 46.3 Q 55 45 55 42.4 L 55 20.6 Q 55 18 52.7 16.7 L 37.3 7.8 Q 35 6.5 32.7 7.8 L 17.3 16.7 Q 15 18 15 20.6 L 15 30.8"
          stroke={`url(#${hexGradId})`}
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* 4 cột biểu đồ tăng dần ôm theo đáy chữ V của lục giác */}
        <g clipPath={`url(#${clipId})`} fill={`url(#${hexGradId})`}>
          <rect x="20.4" y="40.5" width="4.8" height="15" rx="1.6" />
          <rect x="27.4" y="37.2" width="4.8" height="18" rx="1.6" />
          <rect x="34.4" y="33.5" width="4.8" height="22" rx="1.6" />
          <rect x="41.4" y="28.8" width="4.8" height="26" rx="1.6" />
        </g>

        {/* Mũi tên tăng trưởng uốn cong nổi bật vút từ trái qua phải */}
        <path
          d="M 10.2 28.4 C 4.2 31.6, 3.6 37.8, 12.2 38.8 C 22.8 40.0, 35.6 34.4, 44.6 28.2 L 46.4 30.8 L 51.6 22.4 L 41.2 23.1 L 42.8 25.4 C 34.2 30.8, 22.2 34.6, 13.6 33.8 C 9.2 33.3, 8.6 30.8, 10.2 28.4 Z"
          fill={`url(#${arrowGradId})`}
        />
      </svg>

      {showText && (
        <span className="flex flex-col leading-none">
          <span
            className={[
              "font-extrabold tracking-[0.08em]",
              cfg.text,
              isInverse ? "text-white" : "text-ink-primary",
            ].join(" ")}
          >
            FIN
            <span
              className={
                isInverse
                  ? "text-sky-200"
                  : "bg-gradient-to-r from-[#8B7BF8] via-[#6C5CE7] to-[#38BDF8] bg-clip-text text-transparent"
              }
            >
              P
            </span>
          </span>
          {showTagline && (
            <span
              className={[
                "mt-0.5 font-semibold tracking-[0.16em] uppercase",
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
