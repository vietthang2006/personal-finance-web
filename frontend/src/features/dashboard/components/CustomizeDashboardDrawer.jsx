import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, RotateCcw } from "lucide-react";
import { Button, Drawer, SegmentedControl } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function CustomizeDashboardDrawer({
  open,
  onClose,
  widgets,
  density = "comfortable",
  onDensityChange,
  onToggle,
  onMove,
  onReorder,
  onReset,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  return (
    <Drawer
      open={open}
      side="right"
      title={isEn ? "Customize Command Center" : "Tùy chỉnh Trung tâm Tổng quan"}
      subtitle={
        isEn
          ? "Drag to reorder, toggle visibility, or switch density. Saved locally on this browser."
          : "Kéo thả để đổi thứ tự, bật/tắt khu vực hoặc chọn mật độ hiển thị. Chỉ lưu trên trình duyệt này."
      }
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Layout Density Preference */}
        <div className="space-y-2 rounded-[12px] border border-border-soft bg-surface-2 p-3.5">
          <p className="text-xs font-semibold text-ink-primary">
            {isEn ? "Layout density" : "Mật độ hiển thị"}
          </p>
          <SegmentedControl
            size="sm"
            ariaLabel={isEn ? "Layout density" : "Mật độ hiển thị"}
            value={density}
            onChange={onDensityChange}
            options={[
              { value: "comfortable", label: isEn ? "Comfortable" : "Thoải mái" },
              { value: "compact", label: isEn ? "Compact" : "Gọn gàng" },
            ]}
          />
        </div>

        {/* Draggable + Keyboard-Accessible Widget List */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink-secondary">
            {isEn ? "Dashboard sections" : "Các khu vực hiển thị"}
          </p>

          <ul className="space-y-2">
            {widgets.map((w, idx) => (
              <li
                key={w.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overIdx !== idx) setOverIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && dragIdx !== idx) {
                    onReorder?.(dragIdx, idx);
                  }
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={[
                  "flex items-center justify-between gap-2.5 rounded-[12px] border px-3 py-2.5 transition-colors",
                  overIdx === idx && dragIdx !== idx
                    ? "border-brand bg-brand-soft/60"
                    : "border-border bg-surface-2",
                  dragIdx === idx ? "opacity-50" : "",
                ].join(" ")}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <GripVertical
                    className="size-4 shrink-0 cursor-grab text-ink-muted active:cursor-grabbing"
                    aria-hidden="true"
                  />
                  <p
                    className={[
                      "truncate text-[13px] font-medium",
                      w.visible ? "text-ink-primary" : "text-ink-muted line-through",
                    ].join(" ")}
                  >
                    {isEn ? w.en : w.vi}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMove(w.id, "up")}
                    aria-label={isEn ? `Move ${w.en} up` : `Đưa ${w.vi} lên trên`}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border border-border bg-surface-1 text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowUp className="size-3.5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === widgets.length - 1}
                    onClick={() => onMove(w.id, "down")}
                    aria-label={isEn ? `Move ${w.en} down` : `Đưa ${w.vi} xuống dưới`}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border border-border bg-surface-1 text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowDown className="size-3.5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggle(w.id)}
                    aria-pressed={w.visible}
                    aria-label={
                      w.visible
                        ? isEn
                          ? `Hide ${w.en}`
                          : `Ẩn ${w.vi}`
                        : isEn
                          ? `Show ${w.en}`
                          : `Hiện ${w.vi}`
                    }
                    className={[
                      "inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border transition-colors",
                      w.visible
                        ? "border-brand-border bg-brand-soft text-brand-700"
                        : "border-border bg-surface-1 text-ink-muted hover:text-ink-primary",
                    ].join(" ")}
                  >
                    {w.visible ? (
                      <Eye className="size-3.5" strokeWidth={2} />
                    ) : (
                      <EyeOff className="size-3.5" strokeWidth={2} />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between border-t border-border-soft pt-4">
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "Reset default" : "Khôi phục mặc định"}</span>
          </Button>
          <Button size="sm" onClick={onClose}>
            {isEn ? "Done" : "Xong"}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
