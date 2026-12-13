import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquare, X } from 'lucide-react';
import { MASTER_DATA, getActiveStudents } from '../../config/masterData';
import type { TaskStatusRecord, TaskWithMetrics } from '../../types';
import { buildWhatsAppAnnouncement } from '../../utils/format';

interface WhatsAppModalProps {
  open: boolean;
  task: TaskWithMetrics | null;
  statuses: TaskStatusRecord[];
  onClose: () => void;
}

export function WhatsAppModal({ open, task, statuses, onClose }: WhatsAppModalProps) {
  const [copied, setCopied] = useState(false);

  const announcementText = useMemo(() => {
    if (!task) return '';
    const statusMap = new Map(
      statuses.filter((s) => s.taskId === task.taskId).map((s) => [s.studentId, s.completionStatus])
    );
    const pendingStudents = getActiveStudents(MASTER_DATA).filter(
      (student) => statusMap.get(student.studentId) !== 'Completed'
    );
    return buildWhatsAppAnnouncement(task, pendingStudents, MASTER_DATA.className);
  }, [task, statuses]);

  if (!open || !task) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(announcementText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(announcementText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white shadow-2xl dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4 dark:border-[#333333]">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2
              id="wa-modal-title"
              className="font-display text-base font-semibold text-[#171717] dark:text-white"
            >
              Pengumuman WhatsApp Otomatis
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B] dark:hover:text-white"
            aria-label="Tutup modal pengumuman"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
            Teks di bawah dibuat langsung dari daftar 26 siswa resmi yang berstatus <strong>Belum Selesai</strong> untuk tugas <strong>{task.title}</strong>.
          </p>

          <textarea
            readOnly
            rows={12}
            value={announcementText}
            className="w-full rounded-xl border border-[#E5E5E5] bg-[#F7F7F8] p-4 font-sans text-sm leading-relaxed text-[#171717] outline-none dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white"
          />

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Teks Tersalin' : 'Salin ke Clipboard'}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#D71920] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              Buka WhatsApp
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
