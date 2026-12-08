import { useCallback, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { ToastContext, type ToastMessage } from "./toastContextStore";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-full max-w-sm flex-col gap-2.5">
        <AnimatePresence>
          {toasts.map((t) => {
            const toneStyle =
              t.tone === "success"
                ? "border-[#315CFF]/30 bg-white/95 text-[#172A3A] dark:border-[#315CFF]/45 dark:bg-[#132331]/95 dark:text-[#FFFFFF]"
                : t.tone === "error"
                ? "border-[#F28C6B]/55 bg-[#FFF9F6]/95 text-[#172A3A] dark:border-[#F28C6B]/45 dark:bg-[#2F1B1D]/95 dark:text-[#FFFFFF]"
                : "border-[#172A3A]/12 bg-white/95 text-[#172A3A] dark:border-white/[0.12] dark:bg-[#172A3A]/95 dark:text-[#FFFFFF]";

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.2 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 backdrop-blur-md shadow-[0_12px_30px_rgba(23,42,58,0.12)] ${toneStyle}`}
              >
                {t.tone === "success" ? (
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#315CFF] dark:text-[#7896FF]" />
                ) : t.tone === "error" ? (
                  <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#C95C3A] dark:text-[#F28C6B]" />
                ) : (
                  <Info size={18} className="mt-0.5 shrink-0 text-[#87939A]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{t.title}</p>
                  {t.description && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Close notification"
                  className="rounded-md p-1 text-[#87939A] transition hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:hover:bg-white/[0.08] dark:hover:text-[#FFFFFF]"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
