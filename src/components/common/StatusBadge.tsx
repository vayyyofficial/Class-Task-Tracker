interface StatusBadgeProps {
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  label: string;
}

export function StatusBadge({ tone, label }: StatusBadgeProps) {
  const styles: Record<StatusBadgeProps['tone'], string> = {
    success: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900/60',
    warning: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900/60',
    danger: 'text-[#D71920] bg-[#D71920]/5 border-[#D71920]/30 dark:text-[#EF4444] dark:bg-[#EF4444]/10 dark:border-[#EF4444]/40',
    neutral: 'text-[#737373] bg-[#F7F7F8] border-[#E5E5E5] dark:text-[#A3A3A3] dark:bg-[#1B1B1B] dark:border-[#333333]',
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}>
      {label}
    </span>
  );
}
