import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "./Button";
import Input from "./Input";
import Modal from "./Modal";

/**
 * Confirmation dialog for destructive actions.
 * Supports optional `confirmText` typing guard for irreversible bulk/account actions.
 */
export default function ConfirmDialog({
  title,
  description,
  consequence,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmText = "",
  confirmPrompt,
  danger = true,
  loading = false,
  onConfirm,
  onClose,
}) {
  const [typed, setTyped] = useState("");
  const needsTyping = Boolean(confirmText);
  const canConfirm = !needsTyping || typed.trim() === confirmText;

  return (
    <Modal title={title} size="sm" onClose={onClose} disableClose={loading}>
      <div className="space-y-4">
        {description && (
          <p className="text-sm leading-relaxed text-ink-secondary">{description}</p>
        )}

        {consequence && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-bg px-3.5 py-3 text-[13px] text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{consequence}</span>
          </div>
        )}

        {needsTyping && (
          <Input
            label={confirmPrompt || `Type "${confirmText}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={confirmText}
            containerClassName="mb-0"
            autoComplete="off"
          />
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            loading={loading}
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
