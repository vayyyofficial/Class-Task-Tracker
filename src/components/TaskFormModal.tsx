import { useEffect, useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import {
  MASTER_DATA,
  getActiveStudents,
  getInstructorsForSubject,
} from '../config/masterData';
import { api } from '../lib/api';
import type { TaskLifecycleStatus, TaskRecord } from '../types';

interface TaskFormModalProps {
  open: boolean;
  editingTask: TaskRecord | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

function toDatetimeLocalValue(isoOrEmpty: string): string {
  if (!isoOrEmpty) return '';
  const d = new Date(isoOrEmpty);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TaskFormModal({
  open,
  editingTask,
  onClose,
  onSaved,
  onError,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [description, setDescription] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<TaskLifecycleStatus>('Active');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const availableInstructors = useMemo(
    () => getInstructorsForSubject(subjectId, MASTER_DATA),
    [subjectId]
  );

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setSubjectId(editingTask.subjectId);
      setTeacherId(editingTask.teacherId);
      setDescription(editingTask.description);
      setSourceUrl(editingTask.sourceUrl);
      setAttachmentUrl(editingTask.attachmentUrl);
      setCreatedAt(toDatetimeLocalValue(editingTask.createdAt));
      setDeadline(toDatetimeLocalValue(editingTask.deadline));
      setStatus(editingTask.status);
    } else {
      const initialSubId = MASTER_DATA.subjects[0]?.id || '';
      const initialTeachers = getInstructorsForSubject(initialSubId, MASTER_DATA);
      setTitle('');
      setSubjectId(initialSubId);
      setTeacherId(initialTeachers[0]?.id || '');
      setDescription('');
      setSourceUrl('');
      setAttachmentUrl('');
      setCreatedAt(toDatetimeLocalValue(new Date().toISOString()));
      const nextWeek = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      nextWeek.setHours(23, 59, 0, 0);
      setDeadline(toDatetimeLocalValue(nextWeek.toISOString()));
      setStatus('Active');
    }
  }, [open, editingTask]);

  const handleSubjectChange = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    const mapped = getInstructorsForSubject(nextSubjectId, MASTER_DATA);
    if (!mapped.some((inst) => inst.id === teacherId)) {
      setTeacherId(mapped[0]?.id || '');
    }
  };

  if (!open) return null;

  const activeStudentsCount = getActiveStudents(MASTER_DATA).length;
  const missingMasterData =
    MASTER_DATA.subjects.length === 0 || availableInstructors.length === 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onError('Ukuran lampiran maksimal 5 MB.');
      return;
    }

    setUploading(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(file);
      });

      const uploaded = await api.uploadAttachment({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        taskId: editingTask?.taskId,
      });
      setAttachmentUrl(uploaded.driveUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunggah file ke Google Drive.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missingMasterData) {
      onError('Data mata pelajaran atau guru tidak valid.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        subjectId,
        teacherId,
        description: description.trim(),
        sourceUrl: sourceUrl.trim(),
        attachmentUrl: attachmentUrl.trim(),
        createdAt: createdAt ? new Date(createdAt).toISOString() : new Date().toISOString(),
        deadline: deadline ? new Date(deadline).toISOString() : '',
        status,
      };

      if (editingTask) {
        await api.updateTask(editingTask.taskId, {
          ...payload,
          expectedUpdatedAt: editingTask.updatedAt,
        });
        await onSaved('Tugas berhasil diperbarui di Google Sheets.');
      } else {
        await api.createTask(payload);
        await onSaved(
          `Tugas "${payload.title}" berhasil dibuat dan status Pending dibuat untuk ${activeStudentsCount} siswa.`
        );
      }
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white shadow-2xl dark:border-[#333333] dark:bg-[#222222]">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4 dark:border-[#333333]">
          <h2
            id="task-form-title"
            className="font-display text-base font-semibold text-[#171717] dark:text-white"
          >
            {editingTask ? 'Edit Tugas' : 'Buat Tugas Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B] dark:hover:text-white"
            aria-label="Tutup form tugas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
              Nama Tugas *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Praktikum Konfigurasi Kabel UTP"
              className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Mata Pelajaran *
              </label>
              <select
                required
                value={subjectId}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
              >
                {MASTER_DATA.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Guru / Pengajar *
              </label>
              <select
                required
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
              >
                {availableInstructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
              Deskripsi & Instruksi Tugas
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan ketentuan pengerjaan, format pengumpulan, atau catatan guru..."
              className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Tanggal Diberikan
              </label>
              <input
                type="datetime-local"
                value={createdAt}
                onChange={(e) => setCreatedAt(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 font-mono text-xs text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Batas Pengumpulan (Deadline) *
              </label>
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 font-mono text-xs text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Link Sumber / Materi (Opsional)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://classroom.google.com/..."
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
                Status Tugas
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskLifecycleStatus)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                <option value="Active">Aktif</option>
                <option value="Completed">Selesai</option>
                <option value="Archived">Diarsipkan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#171717] dark:text-white">
              Lampiran Google Drive (Opsional)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="url"
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="Tempel link Drive atau unggah file di sebelah kanan"
                className="flex-1 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] px-4 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#E5E5E5]/60 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0">
                <Upload className="h-4 w-4" />
                {uploading ? 'Mengunggah...' : 'Unggah ke Drive'}
                <input
                  type="file"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.pptx,.xlsx,.txt"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E5E5E5] pt-4 dark:border-[#333333]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading || missingMasterData}
              className="rounded-lg bg-[#D71920] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              {saving ? 'Menyimpan...' : editingTask ? 'Simpan Perubahan' : 'Buat Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
