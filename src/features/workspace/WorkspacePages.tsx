import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calendar, CalendarClock, Clock, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import {
  Skeleton,
  SkeletonGrid,
  SkeletonList,
  SkeletonSchedule,
  SkeletonSection,
} from '../../components/ui/Skeleton';
import { databaseRepository } from '../../services/database';
import type {
  AcademicPeriodRecord,
  SubjectRecord,
  TeacherRecord,
  TimetableDay,
  TimetableEntryRecord,
} from '../../types';

interface PageProps {
  isAdmin: boolean;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const field = 'w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950';
const panel = 'space-y-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900';
const button = 'rounded-lg bg-[#D71920] px-4 py-2 text-sm font-medium text-white disabled:opacity-50';

export function SubjectsPage({ isAdmin, onSuccess, onError }: PageProps) {
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [teacherIds, setTeacherIds] = useState<string[]>([]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, t] = await Promise.all([
        databaseRepository.getSubjects(isAdmin),
        databaseRepository.getTeachers(isAdmin),
      ]);
      setSubjects(s);
      setTeachers(t);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memuat mata pelajaran.';
      setError(msg);
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [isAdmin]);

  const edit = (s: SubjectRecord) => {
    setSubjectId(s.subjectId);
    setCode(s.code);
    setName(s.name);
    setTeacherIds(s.teacherIds);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await databaseRepository.saveSubject({
        subjectId: subjectId || undefined,
        code,
        name,
        teacherIds,
      });
      setSubjectId('');
      setCode('');
      setName('');
      setTeacherIds([]);
      await load();
      onSuccess('Mata pelajaran tersimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan mata pelajaran.');
    }
  };

  const archive = async (s: SubjectRecord) => {
    if (!window.confirm(`Arsipkan ${s.name}? Tugas lama tetap tersimpan.`)) return;
    try {
      await databaseRepository.archiveSubject(s.subjectId);
      await load();
      onSuccess('Mata pelajaran diarsipkan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengarsipkan mapel.');
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Mata Pelajaran</h1>
        <p className="mt-1 text-sm text-neutral-500">Kelola mapel dan guru pengampu.</p>
      </header>

      {isAdmin && (
        <form className={panel} onSubmit={save}>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={field} placeholder="Kode mapel" required value={code} onChange={(e) => setCode(e.target.value)} />
            <input className={field} placeholder="Nama mata pelajaran" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <label className="block text-sm font-medium">
            Guru pengampu
            <select
              multiple
              className={`${field} mt-1 min-h-32`}
              value={teacherIds}
              onChange={(e) => setTeacherIds(Array.from(e.currentTarget.selectedOptions, (o) => o.value))}
            >
              {teachers.filter((t) => t.isActive).map((t) => (
                <option key={t.teacherId} value={t.teacherId}>
                  {t.name}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-neutral-500">Gunakan Ctrl/⌘ untuk memilih beberapa guru.</span>
          </label>
          <div className="flex gap-2">
            <button className={button}>{subjectId ? 'Simpan Perubahan' : 'Tambah Mapel'}</button>
            {subjectId && (
              <button
                type="button"
                className="rounded-lg border px-4 py-2 text-sm dark:border-neutral-700"
                onClick={() => {
                  setSubjectId('');
                  setCode('');
                  setName('');
                  setTeacherIds([]);
                }}
              >
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      {loading && subjects.length === 0 ? (
        <SkeletonSection label="Memuat daftar mata pelajaran...">
          <SkeletonGrid count={4} colsClass="grid-cols-1 md:grid-cols-2" />
        </SkeletonSection>
      ) : error && subjects.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="Belum ada mata pelajaran"
          description="Daftar mata pelajaran akan tampil di sini setelah ditambahkan."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {subjects.map((s) => (
            <article key={s.subjectId} className={panel}>
              <h2 className="font-semibold">{s.name}</h2>
              <p className="text-xs text-neutral-500">
                {s.code}
                {!s.isActive ? ' · Diarsipkan' : ''}
              </p>
              <p className="text-sm">
                {s.teacherIds.map((id) => teachers.find((t) => t.teacherId === id)?.name || id).join(', ') ||
                  'Guru belum ditentukan'}
              </p>
              {isAdmin && s.isActive && (
                <div className="flex gap-2">
                  <button className="rounded-lg border px-3 py-2 text-xs dark:border-neutral-700" onClick={() => edit(s)}>
                    Edit
                  </button>
                  <button className="rounded-lg border px-3 py-2 text-xs dark:border-neutral-700" onClick={() => archive(s)}>
                    Arsipkan
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AcademicPeriodsPage({ isAdmin, onSuccess, onError }: PageProps) {
  const [periods, setPeriods] = useState<AcademicPeriodRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodId, setPeriodId] = useState('');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [semester, setSemester] = useState<'Gasal' | 'Genap'>('Gasal');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'Archived'>('Archived');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setPeriods(await databaseRepository.getAcademicPeriods(isAdmin));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memuat periode akademik.';
      setError(msg);
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [isAdmin]);

  const clear = () => {
    setPeriodId('');
    setAcademicYear('2026/2027');
    setSemester('Gasal');
    setStartDate('');
    setEndDate('');
    setName('');
    setNotes('');
    setEditStatus('Archived');
  };

  const edit = (p: AcademicPeriodRecord) => {
    setPeriodId(p.periodId);
    setAcademicYear(p.academicYear);
    setSemester(p.semester);
    setStartDate(p.startDate);
    setEndDate(p.endDate);
    setName(p.name);
    setNotes(p.notes);
    setEditStatus(p.status);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await databaseRepository.saveAcademicPeriod({
        periodId: periodId || undefined,
        academicYear,
        semester,
        startDate,
        endDate,
        name,
        status: periodId ? editStatus : 'Archived',
        notes,
      });
      clear();
      await load();
      onSuccess('Periode akademik tersimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan periode.');
    }
  };

  const activate = async (id: string) => {
    try {
      await databaseRepository.activateAcademicPeriod(id);
      await load();
      onSuccess('Periode aktif diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengaktifkan periode.');
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Pengaturan Akademik</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Aktifkan satu periode. Tugas terdahulu tetap berada pada periode asalnya.
        </p>
      </header>

      {isAdmin && (
        <form onSubmit={save} className={panel}>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={field} required value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="Tahun ajaran, mis. 2026/2027" />
            <select className={field} value={semester} onChange={(e) => setSemester(e.target.value as 'Gasal' | 'Genap')}>
              <option>Gasal</option>
              <option>Genap</option>
            </select>
            <input className={field} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <input className={field} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <input className={`${field} sm:col-span-2`} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama periode" />
            <textarea className={`${field} sm:col-span-2`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan (opsional)" />
          </div>
          <div className="flex gap-2">
            <button className={button}>{periodId ? 'Simpan Perubahan' : 'Tambah Periode'}</button>
            {periodId && (
              <button type="button" className="rounded-lg border px-4 py-2 text-sm dark:border-neutral-700" onClick={clear}>
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      {loading && periods.length === 0 ? (
        <SkeletonSection label="Memuat periode akademik...">
          <SkeletonList rows={3} />
        </SkeletonSection>
      ) : error && periods.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : periods.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title="Belum ada periode akademik"
          description="Tambahkan periode akademik untuk mengelompokkan tugas berdasarkan semester."
        />
      ) : (
        <div className="space-y-3">
          {periods.map((p) => (
            <article key={p.periodId} className={`${panel} flex flex-wrap items-center justify-between`}>
              <div>
                <h2 className="font-semibold">{p.name}</h2>
                <p className="text-sm text-neutral-500">
                  {p.academicYear} · {p.semester} · {p.status}
                </p>
                <p className="text-xs text-neutral-500">
                  {p.startDate || 'Tanggal mulai belum diatur'} – {p.endDate || 'Tanggal akhir belum diatur'}
                </p>
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  {p.status !== 'Active' && (
                    <button className={button} onClick={() => activate(p.periodId)}>
                      Aktifkan
                    </button>
                  )}
                  <button className="rounded-lg border px-3 py-2 text-xs dark:border-neutral-700" onClick={() => edit(p)}>
                    Edit
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const TIMETABLE_DAYS: readonly TimetableDay[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getTodayIndonesianDay(): TimetableDay | null {
  try {
    const weekday = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
    }).format(new Date());
    const normalized = weekday.charAt(0).toUpperCase() + weekday.slice(1).toLowerCase();
    return TIMETABLE_DAYS.includes(normalized as TimetableDay) ? (normalized as TimetableDay) : null;
  } catch {
    return null;
  }
}

export function TimetablePage({ isAdmin, onSuccess, onError }: PageProps) {
  const [entries, setEntries] = useState<TimetableEntryRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mastersLoading, setMastersLoading] = useState(isAdmin);
  const [mastersError, setMastersError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [day, setDay] = useState<TimetableDay>('Senin');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:30');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await databaseRepository.getTimetableEntries();
      if (isMountedRef.current) setEntries(list);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memuat jadwal pelajaran.';
      if (isMountedRef.current) setError(msg);
      onErrorRef.current(msg);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, []);

  const loadMasters = useCallback(async () => {
    if (!isAdmin) return;
    setMastersLoading(true);
    setMastersError(null);
    try {
      const [subList, tchList] = await Promise.all([
        databaseRepository.getSubjects(false),
        databaseRepository.getTeachers(false),
      ]);
      if (!isMountedRef.current) return;
      setSubjects(subList.filter((s) => s.isActive));
      setTeachers(tchList.filter((t) => t.isActive));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memuat master guru & mata pelajaran.';
      if (isMountedRef.current) setMastersError(msg);
    } finally {
      if (isMountedRef.current) setMastersLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    void loadMasters();
  }, [loadMasters]);

  const todayName = useMemo(() => getTodayIndonesianDay(), []);

  const groupedByDay = useMemo(() => {
    const map = new Map<TimetableDay, TimetableEntryRecord[]>();
    for (const d of TIMETABLE_DAYS) map.set(d, []);
    for (const entry of entries) {
      const list = map.get(entry.day);
      if (list) list.push(entry);
    }
    return TIMETABLE_DAYS.map((d) => ({
      day: d,
      items: (map.get(d) || []).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    })).filter((g) => g.items.length > 0);
  }, [entries]);

  const openCreateForm = () => {
    setEditingId(null);
    setDay(todayName || 'Senin');
    setStartTime('07:00');
    setEndTime('08:30');
    setSubjectId(subjects[0]?.subjectId || '');
    setTeacherId(teachers[0]?.teacherId || '');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (entry: TimetableEntryRecord) => {
    setEditingId(entry.entryId);
    setDay(entry.day);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setSubjectId(entry.subjectId);
    setTeacherId(entry.teacherId);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!startTime || !endTime) {
      setFormError('Jam mulai dan jam selesai wajib diisi.');
      return;
    }
    if (startTime >= endTime) {
      setFormError('Jam mulai harus lebih awal daripada jam selesai.');
      return;
    }
    if (!subjectId || !subjects.some((s) => s.subjectId === subjectId)) {
      setFormError('Pilih mata pelajaran dari daftar master.');
      return;
    }
    if (!teacherId || !teachers.some((t) => t.teacherId === teacherId)) {
      setFormError('Pilih guru pengajar dari daftar master.');
      return;
    }

    const conflict = entries.find(
      (item) =>
        item.entryId !== editingId &&
        item.day === day &&
        startTime < item.endTime &&
        endTime > item.startTime
    );
    if (conflict) {
      setFormError(
        `Jadwal bentrok pada hari ${day} dengan ${conflict.subjectName} (${conflict.startTime}–${conflict.endTime}).`
      );
      return;
    }

    setSaving(true);
    try {
      await databaseRepository.saveTimetableEntry({
        entryId: editingId || undefined,
        day,
        startTime,
        endTime,
        subjectId,
        teacherId,
      });
      await loadEntries();
      setFormOpen(false);
      setEditingId(null);
      onSuccess(editingId ? 'Jadwal pelajaran berhasil diperbarui.' : 'Jadwal pelajaran berhasil ditambahkan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan jadwal pelajaran.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: TimetableEntryRecord) => {
    if (!window.confirm(`Hapus jadwal ${entry.day} ${entry.startTime}–${entry.endTime} (${entry.subjectName})?`)) {
      return;
    }
    setDeletingId(entry.entryId);
    try {
      await databaseRepository.deleteTimetableEntry(entry.entryId);
      setEntries((prev) => prev.filter((item) => item.entryId !== entry.entryId));
      onSuccess('Jadwal pelajaran berhasil dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus jadwal pelajaran.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            Jadwal Pelajaran
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Jadwal pelajaran resmi X ICP TKJ disusun berdasarkan hari dan jam belajar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadEntries()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Jadwal
            </button>
          )}
        </div>
      </header>

      {isAdmin && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#E5E5E5] bg-white p-5 shadow-xs dark:border-[#333333] dark:bg-[#222222]"
        >
          <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3 dark:border-[#333333]">
            <h2 className="font-display text-base font-semibold text-[#171717] dark:text-white">
              {editingId ? 'Edit Entri Jadwal' : 'Tambah Jadwal Pelajaran'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B]"
              aria-label="Tutup form jadwal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#D71920] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#EF4444]">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-[#171717] dark:text-white">
              Hari
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as TimetableDay)}
                className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              >
                {TIMETABLE_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#171717] dark:text-white">
              Jam Mulai
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </label>

            <label className="block text-xs font-medium text-[#171717] dark:text-white">
              Jam Selesai
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
              />
            </label>
          </div>

          {mastersLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full rounded-lg" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ) : mastersError ? (
            <ErrorState message={mastersError} onRetry={() => void loadMasters()} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[#171717] dark:text-white">
                Mata Pelajaran
                {subjects.length === 0 ? (
                  <p className="mt-1.5 rounded-lg border border-dashed border-[#E5E5E5] px-3 py-2 text-xs text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
                    Master mata pelajaran belum tersedia.
                  </p>
                ) : (
                  <select
                    required
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  >
                    <option value="">-- Pilih Mata Pelajaran --</option>
                    {subjects.map((s) => (
                      <option key={s.subjectId} value={s.subjectId}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="block text-xs font-medium text-[#171717] dark:text-white">
                Guru Pengajar
                {teachers.length === 0 ? (
                  <p className="mt-1.5 rounded-lg border border-dashed border-[#E5E5E5] px-3 py-2 text-xs text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
                    Master guru belum tersedia.
                  </p>
                ) : (
                  <select
                    required
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
                  >
                    <option value="">-- Pilih Guru Pengajar --</option>
                    {teachers.map((t) => (
                      <option key={t.teacherId} value={t.teacherId}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || mastersLoading || subjects.length === 0 || teachers.length === 0}
              className="rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      )}

      {loading && entries.length === 0 ? (
        <SkeletonSection label="Memuat jadwal pelajaran...">
          <SkeletonSchedule rows={5} />
        </SkeletonSection>
      ) : error && entries.length === 0 ? (
        <ErrorState message={error} onRetry={() => void loadEntries()} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="Belum Ada Jadwal Pelajaran"
          description="Jadwal pelajaran kelas akan tampil di sini setelah ditambahkan oleh pengelola."
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D71920] px-4 py-2 text-xs font-medium text-white hover:bg-[#B5121B] dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Jadwal Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => {
            const isToday = group.day === todayName;
            return (
              <div
                key={group.day}
                className={`overflow-hidden rounded-xl border bg-white dark:bg-[#222222] ${
                  isToday
                    ? 'border-[#D71920]/40 dark:border-[#EF4444]/40'
                    : 'border-[#E5E5E5] dark:border-[#333333]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-[#E5E5E5] bg-[#F7F7F8] px-5 py-3 dark:border-[#333333] dark:bg-[#1B1B1B]">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm font-bold text-[#171717] dark:text-white">
                      {group.day}
                    </h2>
                    {isToday && (
                      <span className="rounded-full bg-[#D71920]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]">
                        Hari Ini
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                    {group.items.length} sesi
                  </span>
                </div>

                {/* Mobile Vertical Cards */}
                <div className="divide-y divide-[#E5E5E5]/70 sm:hidden dark:divide-[#333333]">
                  {group.items.map((item) => (
                    <div key={item.entryId} className="space-y-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F7F7F8] px-2 py-1 font-mono text-xs font-semibold tabular-nums text-[#171717] dark:bg-[#1B1B1B] dark:text-white">
                          <Clock className="h-3 w-3 text-[#D71920] dark:text-[#EF4444]" />
                          {item.startTime} – {item.endTime}
                        </span>
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              aria-label="Edit jadwal"
                              className="rounded-lg border border-[#E5E5E5] p-1.5 text-[#737373] hover:text-[#171717] dark:border-[#333333] dark:text-[#A3A3A3] dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === item.entryId}
                              onClick={() => void handleDelete(item)}
                              aria-label="Hapus jadwal"
                              className="rounded-lg border border-[#E5E5E5] p-1.5 text-[#D71920] disabled:opacity-50 dark:border-[#333333] dark:text-[#EF4444]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="font-display text-sm font-semibold text-[#171717] dark:text-white">
                        {item.subjectName}
                      </p>
                      <p className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                        {item.teacherName}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop Structured Table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E5E5E5]/70 text-xs font-medium text-[#737373] dark:border-[#333333] dark:text-[#A3A3A3]">
                      <tr>
                        <th className="w-36 px-5 py-2.5">Jam</th>
                        <th className="px-4 py-2.5">Mata Pelajaran</th>
                        <th className="px-4 py-2.5">Guru Pengajar</th>
                        {isAdmin && <th className="w-24 px-5 py-2.5 text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5]/70 dark:divide-[#333333]">
                      {group.items.map((item) => (
                        <tr key={item.entryId} className="hover:bg-[#F7F7F8] dark:hover:bg-[#1B1B1B]">
                          <td className="px-5 py-3 font-mono text-xs font-semibold tabular-nums text-[#171717] dark:text-white whitespace-nowrap">
                            {item.startTime} – {item.endTime}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#171717] dark:text-white">
                            {item.subjectName}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#737373] dark:text-[#A3A3A3]">
                            {item.teacherName}
                          </td>
                          {isAdmin && (
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(item)}
                                  title="Edit Jadwal"
                                  className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:text-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:text-[#EF4444]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === item.entryId}
                                  onClick={() => void handleDelete(item)}
                                  title="Hapus Jadwal"
                                  className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-[#737373] hover:text-[#D71920] disabled:opacity-50 dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-[#A3A3A3] dark:hover:text-[#EF4444]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
