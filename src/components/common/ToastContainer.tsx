import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 z-50 flex flex-col gap-2 sm:right-4 sm:left-auto sm:w-full sm:max-w-sm lg:bottom-4">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-sm ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-white text-[#171717] dark:border-emerald-900/60 dark:bg-[#222222] dark:text-white'
                : toast.type === 'error'
                  ? 'border-[#D71920]/40 bg-white text-[#171717] dark:border-[#EF4444]/50 dark:bg-[#222222] dark:text-white'
                  : 'border-[#E5E5E5] bg-white text-[#171717] dark:border-[#333333] dark:bg-[#222222] dark:text-white'
            }`}
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D71920] dark:text-[#EF4444]" />
            )}
            {toast.type === 'info' && (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#171717] dark:text-white" />
            )}
            <p className="flex-1 text-sm leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B] dark:hover:text-white"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
