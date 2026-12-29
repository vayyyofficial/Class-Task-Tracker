import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-[#E5E5E5] bg-white p-10 text-center dark:border-[#333333] dark:bg-[#222222]"
    >
      {icon && (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F7F8] text-[#737373] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
          {icon}
        </div>
      )}
      <p className="text-sm font-semibold text-[#171717] dark:text-white">{title}</p>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </motion.div>
  );
}
