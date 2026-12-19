import { useEffect, useRef, useState } from "react";

/**
 * Lightweight scroll-triggered reveal wrapper for Landing Page sections.
 * Smoothly pushes each section upward as it enters the viewport.
 * Respects prefers-reduced-motion and triggers once per section.
 */
export default function RevealOnScroll({
  children,
  delay = 0,
  className = "",
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    return Boolean(
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );
  });

  useEffect(() => {
    const prefersReduced = Boolean(
      typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );
    if (prefersReduced) return undefined;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setVisible(entry.isIntersecting);
        });
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -36px 0px",
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delay}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={[
        "transition-[opacity,transform] duration-[680ms] will-change-[opacity,transform]",
        visible ? "translate-y-0 opacity-100" : "translate-y-7 opacity-0",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}
