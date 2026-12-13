import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-[#E5E5E5] bg-white p-10 text-center dark:border-[#333333] dark:bg-[#222222]">
      {icon && <div className="mx-auto mb-3 flex justify-center text-[#737373] dark:text-[#A3A3A3]">{icon}</div>}
      <p className="text-sm font-semibold text-[#171717] dark:text-white">{title}</p>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
