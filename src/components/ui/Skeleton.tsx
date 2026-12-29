import type { ReactNode } from 'react';

interface BaseProps {
  className?: string;
}

export function Skeleton({ className = '' }: BaseProps) {
  return <div aria-hidden="true" className={`ctt-shimmer rounded-md ${className}`} />;
}

export function SkeletonTitle({ className = 'h-6 w-48' }: BaseProps) {
  return <Skeleton className={`rounded-lg ${className}`} />;
}

export function SkeletonText({
  lines = 2,
  className = '',
}: BaseProps & { lines?: number }) {
  const widths = ['w-full', 'w-5/6', 'w-2/3', 'w-4/5'];
  return (
    <div aria-hidden="true" className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton key={idx} className={`h-3.5 ${widths[idx % widths.length]}`} />
      ))}
    </div>
  );
}

export function SkeletonAvatar({ size = 'md', className = '' }: BaseProps & { size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  return <Skeleton className={`shrink-0 rounded-full ${dims} ${className}`} />;
}

export function SkeletonImage({
  aspectClass = 'aspect-video',
  className = '',
}: BaseProps & { aspectClass?: string }) {
  return <Skeleton className={`w-full rounded-xl ${aspectClass} ${className}`} />;
}

export function SkeletonCard({ className = '' }: BaseProps) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl border border-[#E5E5E5] bg-white p-5 dark:border-[#333333] dark:bg-[#222222] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-3 h-5 w-3/4 rounded-lg" />
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-2 w-full rounded-full" />
      </div>
    </div>
  );
}

export function SkeletonList({
  rows = 5,
  className = '',
}: BaseProps & { rows?: number }) {
  return (
    <div
      aria-hidden="true"
      className={`divide-y divide-[#E5E5E5]/70 rounded-xl border border-[#E5E5E5] bg-white dark:divide-[#333333] dark:border-[#333333] dark:bg-[#222222] ${className}`}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({
  count = 6,
  colsClass = 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3',
  className = '',
}: BaseProps & { count?: number; colsClass?: string }) {
  return (
    <div aria-hidden="true" className={`grid gap-4 ${colsClass} ${className}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </div>
  );
}

export function SkeletonTable({
  rows = 6,
  cols = 4,
  className = '',
}: BaseProps & { rows?: number; cols?: number }) {
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222] ${className}`}
    >
      <div className="grid gap-4 border-b border-[#E5E5E5] bg-[#F7F7F8] px-5 py-3 dark:border-[#333333] dark:bg-[#1B1B1B]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 w-20" />
        ))}
      </div>
      <div className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid items-center gap-4 px-5 py-3.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, cIdx) => (
              <Skeleton
                key={cIdx}
                className={`h-3.5 ${cIdx === 0 ? 'w-3/4' : cIdx === cols - 1 ? 'ml-auto w-14' : 'w-2/3'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonProfile({ className = '' }: BaseProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 dark:border-[#333333] dark:bg-[#222222] ${className}`}
    >
      <SkeletonAvatar size="md" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
  );
}

export function SkeletonSchedule({ rows = 5, className = '' }: BaseProps & { rows?: number }) {
  return (
    <div aria-hidden="true" className={`space-y-4 ${className}`}>
      {[0, 1].map((dayIdx) => (
        <div
          key={dayIdx}
          className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]"
        >
          <div className="flex items-center justify-between border-b border-[#E5E5E5] bg-[#F7F7F8] px-5 py-3 dark:border-[#333333] dark:bg-[#1B1B1B]">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
          <div className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
            {Array.from({ length: dayIdx === 0 ? rows : Math.max(2, rows - 2) }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <Skeleton className="h-4 w-24 font-mono" />
                <Skeleton className="h-4 w-52 max-w-full flex-1" />
                <Skeleton className="h-3.5 w-36" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonSection({
  label = 'Memuat data...',
  children,
  className = '',
}: BaseProps & { label?: string; children: ReactNode }) {
  return (
    <div aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  );
}
