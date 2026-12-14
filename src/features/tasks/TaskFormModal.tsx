import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Trash2, Upload, X } from 'lucide-react';
import {
  MASTER_DATA,
  getActiveStudents,
} from '../../config/masterData';
import { databaseRepository } from '../../services/database';
import type { AdminUserPublic, TaskLifecycleStatus, TaskRecord } from '../../types';
import type { SubjectRecord, TeacherRecord } from '../../types';
import { isImageUrl, jakartaDateTimeInputToIso, jakartaDateTimeInputValue, safeHttpUrl } from '../../utils/format';

interface TaskFormModalProps {
  open: boolean;
  editingTask: TaskRecord | null;
  actor: AdminUserPublic | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function TaskFormModal({
  open,
  editingTask,
  actor,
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
  const [attachmentPath, setAttachmentPath] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<TaskLifecycleStatus>('Active');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);

  const availableInstructors = useMemo(
    () => {
      const subject = subjects.find((item) => item.subjectId === subjectId);
      return teachers.filter((teacher) => teacher.isActive && (!subject || subject.teacherIds.includes(teacher.teacherId)));
    },
    [subjectId, subjects, teachers]
  );

  useEffect(() => {
    if (!open) return;
    Promise.all([databaseRepository.getSubjects(), databaseRepository.getTeachers()])
      .then(([nextSubjects, nextTeachers]) => { setSubjects(nextSubjects); setTeachers(nextTeachers); })
      .catch((err) => onError(err instanceof Error ? err.message : 'Master data tidak dapat dimuat.'));
  }, [open, onError]);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setSubjectId(editingTask.subjectId);
      setTeacherId(editingTask.teacherId);
      setDescription(editingTask.description);
      setSourceUrl(editingTask.sourceUrl);
      setAttachmentUrl(editingTask.attachmentUrl);
      setAttachmentPath(editingTask.attachmentPath || '');
      setAttachmentName(editingTask.attachmentName || '');
      setCreatedAt(jakartaDateTimeInputValue(editingTask.createdAt));
      setDeadline(jakartaDateTimeInputValue(editingTask.deadline));
      setStatus(editingTask.status);
    } else {
      const initialSubId = subjects[0]?.subjectId || '';
      setTitle('');
      setSubjectId(initialSubId);
      setTeacherId('');
      setDescription('');
      setSourceUrl('');
      setAttachmentUrl('');
      setAttachmentPath('');
      setAttachmentName('');
      setCreatedAt(jakartaDateTimeInputValue(new Date().toISOString()));
      const threeDaysAhead = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      setDeadline(`${jakartaDateTimeInputValue(threeDaysAhead.toISOString()).slice(0, 10)}T23:59`);
      setStatus('Active');
    }
  }, [open, editingTask, subjects]);

  const handleSubjectChange = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    const mapped = teachers.filter((teacher) => teacher.isActive && subjects.find((s) => s.subjectId === nextSubjectId)?.teacherIds.includes(teacher.teacherId));
    if (!mapped.some((inst) => inst.teacherId === teacherId)) {
      setTeacherId(mapped[0]?.teacherId || '');
    }
  };

  if (!open) return null;

  const activeStudentsCount = getActiveStudents(MASTER_DATA).length;
  const missingMasterData =
    subjects.length === 0 || availableInstructors.length === 0;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !actor) return;

    setUploading(true);
    try {
      if (attachmentPath) {
        await databaseRepository.deleteAttachment(attachmentPath).catch(() => undefined);
      }
      const uploaded = await databaseRepository.uploadAttachment(file);
      setAttachmentUrl(uploaded.publicUrl);
      setAttachmentPath(uploaded.path);
      setAttachmentName(uploaded.fileName);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunggah lampiran ke Google Drive.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAttachment = async () => {
    if (attachmentPath && actor) {
      setUploading(true);
      try {
        await databaseRepository.deleteAttachment(attachmentPath);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Gagal menghapus file lampiran.');
        setUploading(false);
        return;
      } finally {
        setUploading(false);
      }
    }
    setAttachmentUrl('');
    setAttachmentPath('');
    setAttachmentName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) {
      onError('Sesi admin tidak valid. Silakan login kembali.');
      return;
    }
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
        attachmentPath: attachmentPath.trim(),
        attachmentName: attachmentName.trim(),
        createdAt: createdAt ? jakartaDateTimeInputToIso(createdAt) : new Date().toISOString(),
        deadline: deadline ? jakartaDateTimeInputToIso(deadline) : '',
        status,
      };

      if (editingTask) {
        await databaseRepository.updateTask(editingTask.taskId, {
          ...payload,
          expectedUpdatedAt: editingTask.updatedAt,
        });
        await onSaved('Tugas berhasil diperbarui di Google Spreadsheet.');
      } else {
        await databaseRepository.createTask(payload);
        await onSaved(
          `Tugas "${payload.title}" berhasil dibuat dan status Pending dicatat untuk ${activeStudentsCount} siswa.`
        );
      }
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
    } finally {
      setSaving(false);
    }
  };

  const safePreviewAttachment = safeHttpUrl(attachmentUrl);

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
                {subjects.map((sub) => (
                  <option key={sub.subjectId} value={sub.subjectId}>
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
                  <option key={inst.teacherId} value={inst.teacherId}>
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
                placeholder="https://..."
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
              Lampiran Dokumen / Gambar (Google Drive · Maks 5 MB)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="url"
                value={attachmentUrl}
                onChange={(e) => {
                  setAttachmentUrl(e.target.value);
                  if (!e.target.value) {
                    setAttachmentPath('');
                    setAttachmentName('');
                  }
                }}
                placeholder="Tempel URL file atau unggah ke Google Drive"
                className="flex-1 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-sm text-[#171717] outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/20 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] px-4 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#E5E5E5]/60 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap shrink-0">
                <Upload className="h-4 w-4" />
                {uploading ? 'Mengunggah...' : attachmentUrl ? 'Ganti File' : 'Unggah File'}
                <input
                  type="file"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.pptx,.xlsx,.txt"
                />
              </label>
            </div>

            {safePreviewAttachment && (
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-3 dark:border-[#333333] dark:bg-[#1B1B1B]">
                <div className="flex min-w-0 items-center gap-3">
                  {isImageUrl(safePreviewAttachment) ? (
                    <img
                      src={safePreviewAttachment}
                      alt={attachmentName || 'Preview lampiran'}
                      className="h-11 w-11 shrink-0 rounded-md border border-[#E5E5E5] object-cover dark:border-[#333333]"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white text-[#D71920] dark:bg-[#222222] dark:text-[#EF4444]">
                      <FileText className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#171717] dark:text-white">
                      {attachmentName || 'Lampiran Tugas'}
                    </p>
                    <a
                      href={safePreviewAttachment}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#D71920] hover:underline dark:text-[#EF4444]"
                    >
                      Buka Preview <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveAttachment}
                  disabled={uploading}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D71920]/40 bg-white px-2.5 py-1.5 text-xs font-medium text-[#D71920] hover:bg-[#D71920]/10 dark:border-[#EF4444]/40 dark:bg-[#222222] dark:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            )}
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
