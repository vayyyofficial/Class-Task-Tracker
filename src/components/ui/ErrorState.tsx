import { AlertTriangle, RefreshCw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = 'Gagal Memuat Data',
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
}: ErrorStateProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      role="alert"
      className="rounded-xl border border-[#D71920]/30 bg-white p-8 text-center dark:border-[#EF4444]/40 dark:bg-[#222222]"
    >
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#D71920]/10 text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-[#171717] dark:text-white">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
        {message}
      </p>
      {onRetry && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {retryLabel}
          </button>
        </div>
      )}
    </motion.div>
  );
}
