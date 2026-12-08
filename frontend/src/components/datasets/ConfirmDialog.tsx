import { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, isLoading, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172A3A]/50 p-4 backdrop-blur-xs"
          onClick={() => !isLoading && onCancel()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel w-full max-w-md rounded-xl p-6 text-[#172A3A] dark:text-[#FFFFFF]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                    {description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-[#87939A] transition hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:hover:bg-white/[0.08] dark:hover:text-[#FFFFFF]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="btn-glass-secondary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className="btn-tangerine inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50"
              >
                {isLoading && <Loader2 size={14} className="animate-spin" />}
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
