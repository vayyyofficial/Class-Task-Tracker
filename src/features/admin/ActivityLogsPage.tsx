import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonSection, SkeletonTable } from '../../components/ui/Skeleton';
import { databaseRepository } from '../../services/database';
import type { ActivityLogRecord } from '../../types';
import { formatShortDateTime } from '../../utils/format';

interface ActivityLogsPageProps {
  onError: (msg: string) => void;
}

export function ActivityLogsPage({ onError }: ActivityLogsPageProps) {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const isMountedRef = useRef(true);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await databaseRepository.getActivityLogs(250);
      if (isMountedRef.current) setLogs(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat Activity Log.';
      if (isMountedRef.current) setError(msg);
      onErrorRef.current(msg);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const actionTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action).filter(Boolean))),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (
        q &&
        !log.description.toLowerCase().includes(q) &&
        !(log.adminName || log.adminId).toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, search, actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            Activity Log
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Rekam jejak seluruh perubahan tugas, status siswa, lampiran Drive, laporan PDF, dan administrasi pada sheet ActivityLogs.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#1B1B1B] whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang Log
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 dark:border-[#333333] dark:bg-[#222222]">
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
        >
          <option value="ALL">Semua Jenis Aktivitas</option>
          {actionTypes.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari admin atau detail..."
            className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-2 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#222222]">
        {loading && logs.length === 0 ? (
          <SkeletonSection label="Memuat riwayat aktivitas..." className="p-2">
            <SkeletonTable rows={6} cols={4} className="border-0" />
          </SkeletonSection>
        ) : error && logs.length === 0 ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={fetchLogs} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="Belum ada riwayat aktivitas"
            description="Aktivitas admin dan perubahan tugas akan tercatat secara otomatis di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E5E5] bg-[#F7F7F8] text-xs font-medium text-[#737373] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
                <tr>
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Jenis Aktivitas</th>
                  <th className="px-5 py-3">Detail Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] dark:divide-[#333333]">
                {filtered.map((log) => (
                  <tr key={log.logId} className="hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]">
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#737373] dark:text-[#A3A3A3] whitespace-nowrap">
                      {formatShortDateTime(log.timestamp)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#171717] dark:text-white">
                      {log.adminName || log.adminId}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#D71920] dark:text-[#EF4444]">
                      {log.action}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#171717] dark:text-white">
                      {log.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
