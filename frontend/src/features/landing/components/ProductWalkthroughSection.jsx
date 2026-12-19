import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { VIEWPORT_ONCE, fadeUp, productFrameReveal, staggerContainer } from "../motionPresets";

export default function ProductWalkthroughSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const shouldReduceMotion = useReducedMotion();
  const videoRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [hasError, setHasError] = useState(false);

  function togglePlay() {
    const el = videoRef.current;
    if (!el || hasError) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }

  function handleReplay() {
    const el = videoRef.current;
    if (!el || hasError) return;
    el.currentTime = 0;
    el.play().then(() => setIsPlaying(true)).catch(() => {});
  }

  function toggleMute() {
    const el = videoRef.current;
    if (!el) return;
    const next = !isMuted;
    el.muted = next;
    setIsMuted(next);
  }

  const chapters = isEn
    ? ["Overview", "Wallets & Cards", "Transactions", "Cash Flow Sankey", "Budgets", "Goals"]
    : ["Tổng quan", "Ví & thẻ", "Giao dịch", "Sơ đồ dòng tiền", "Ngân sách", "Mục tiêu"];

  return (
    <section
      id="walkthrough"
      className="border-b border-border bg-surface-alt py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={staggerContainer}
          initial={shouldReduceMotion ? "visible" : "hidden"}
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mx-auto max-w-2xl text-center"
        >
          <motion.p
            variants={fadeUp}
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-700"
          >
            {isEn ? "Real product walkthrough" : "Video trải nghiệm thực tế"}
          </motion.p>
          <motion.h2
            variants={fadeUp}
            className="mt-3 font-editorial text-[30px] font-medium leading-[1.15] tracking-[-0.024em] text-ink-primary sm:text-[42px]"
          >
            {isEn
              ? "See FINP running on real demo data"
              : "Khám phá FINP vận hành thực tế"}
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="mx-auto mt-3 max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary"
          >
            {isEn
              ? "Recorded directly from the live FINP web app using an isolated synthetic statement (84 VND transactions)."
              : "Ghi hình trực tiếp từ ứng dụng FINP thật trên tài khoản demo riêng biệt với 84 giao dịch sao kê tổng hợp."}
          </motion.p>
        </motion.div>

        <motion.div
          variants={productFrameReveal}
          initial={shouldReduceMotion ? "visible" : "hidden"}
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mt-10 overflow-hidden rounded-[20px] border border-border bg-surface-1 shadow-shell"
        >
          {/* Minimal Browser Chrome */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft bg-surface-2 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-border-strong" />
                <span className="size-2.5 rounded-full bg-border-strong" />
                <span className="size-2.5 rounded-full bg-border-strong" />
              </div>
              <span className="ml-1 font-technical text-[11px] text-ink-muted">
                FINP Walkthrough · 1080p · Demo Data
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? (isEn ? "Pause video" : "Tạm dừng") : (isEn ? "Play video" : "Phát video")}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] border border-border bg-surface-1 px-2.5 text-[11px] font-semibold text-ink-primary transition-colors hover:bg-surface-hover"
              >
                {isPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
                <span>{isPlaying ? (isEn ? "Pause" : "Tạm dừng") : (isEn ? "Play" : "Phát")}</span>
              </button>
              <button
                type="button"
                onClick={handleReplay}
                aria-label={isEn ? "Replay video" : "Xem lại từ đầu"}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border border-border bg-surface-1 text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary"
              >
                <RotateCcw className="size-3" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? (isEn ? "Unmute" : "Bật âm thanh") : (isEn ? "Mute" : "Tắt âm thanh")}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border border-border bg-surface-1 text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary"
              >
                {isMuted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
              </button>
            </div>
          </div>

          {/* 16:9 Video Canvas */}
          <div className="relative aspect-video w-full bg-surface-2">
            {hasError ? (
              <img
                src="/images/finp-product-walkthrough-poster.png"
                alt={isEn ? "FINP product walkthrough preview" : "Ảnh xem trước giao diện FINP"}
                className="h-full w-full object-cover"
              />
            ) : (
              <video
                ref={videoRef}
                src="/videos/finp-product-walkthrough.webm"
                poster="/images/finp-product-walkthrough-poster.png"
                muted={isMuted}
                loop
                playsInline
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setHasError(true)}
                onClick={togglePlay}
                className="h-full w-full cursor-pointer object-cover"
              />
            )}

            {!isPlaying && !hasError && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isEn ? "Play FINP walkthrough" : "Phát video giới thiệu FINP"}
                className="group absolute inset-0 flex cursor-pointer items-center justify-center bg-[#14221D]/20 transition-colors hover:bg-[#14221D]/30"
              >
                <span className="flex size-16 items-center justify-center rounded-full bg-brand text-[var(--color-brand-ink)] shadow-lg transition-transform duration-200 group-hover:scale-105">
                  <Play className="ml-0.5 size-6 fill-current" />
                </span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Subtle Chapter Labels Underneath */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-muted">
          {chapters.map((label) => (
            <span
              key={label}
              className="rounded-full border border-border-soft bg-surface-1 px-3 py-1 font-medium text-ink-secondary"
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
