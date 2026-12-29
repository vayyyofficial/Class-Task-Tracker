import { useEffect, useState } from 'react';
import { BookOpen, Calendar, CalendarClock } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import {
  SkeletonGrid,
  SkeletonImage,
  SkeletonList,
  SkeletonSchedule,
  SkeletonSection,
} from '../../components/ui/Skeleton';
import { databaseRepository } from '../../services/database';
import type { AcademicPeriodRecord, SubjectRecord, TeacherRecord, TimetableRecord } from '../../types';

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

export function TimetablePage({ isAdmin, onSuccess, onError }: PageProps) {
  const [record, setRecord] = useState<TimetableRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    setImageLoaded(false);
    try {
      setRecord(await databaseRepository.getTimetable());
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memuat jadwal pelajaran.';
      setError(msg);
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const save = async () => {
    if (!file) return;
    setSaving(true);
    try {
      const next = await databaseRepository.uploadTimetable(file);
      setRecord(next);
      setFile(null);
      await load();
      onSuccess('Jadwal berhasil diunggah.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload jadwal gagal.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Hapus jadwal aktif?')) return;
    try {
      await databaseRepository.deleteTimetable();
      setRecord(null);
      onSuccess('Jadwal dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus jadwal.');
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Jadwal Pelajaran</h1>
        <p className="mt-1 text-sm text-neutral-500">Jadwal terbaru untuk X ICP TKJ.</p>
      </header>

      {isAdmin && (
        <div className={panel}>
          <label className="block text-sm font-medium">
            Unggah jadwal (PNG, JPG, JPEG, WebP · maks. 5 MB)
            <input
              className={`${field} mt-2`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          {preview && <img className="max-h-96 w-full rounded-lg object-contain" src={preview} alt="Pratinjau jadwal" />}
          <div className="flex gap-2">
            {file && (
              <button className={button} disabled={saving} onClick={save}>
                {saving ? 'Mengunggah…' : record ? 'Ganti Jadwal' : 'Simpan Jadwal'}
              </button>
            )}
            {record && (
              <button className="rounded-lg border px-4 py-2 text-sm dark:border-neutral-700" onClick={remove}>
                Hapus Jadwal
              </button>
            )}
          </div>
        </div>
      )}

      {loading && !record ? (
        <SkeletonSection label="Memuat jadwal pelajaran...">
          <SkeletonSchedule rows={4} />
        </SkeletonSection>
      ) : error && !record ? (
        <ErrorState message={error} onRetry={load} />
      ) : record ? (
        <div className={panel}>
          <p className="text-sm text-neutral-500">
            Diunggah {new Date(record.uploadedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
          </p>
          {!imageLoaded && <SkeletonImage aspectClass="aspect-[16/9] max-h-96" />}
          <a href={record.imageUrl} target="_blank" rel="noreferrer" aria-label="Perbesar jadwal">
            <img
              className={`mx-auto max-h-[75vh] cursor-zoom-in rounded-lg object-contain transition-opacity duration-200 ${
                imageLoaded ? 'opacity-100' : 'hidden opacity-0'
              }`}
              src={record.imageUrl}
              alt={`Jadwal ${record.fileName}`}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageLoaded(true)}
            />
          </a>
        </div>
      ) : (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="Jadwal belum diunggah"
          description="Jadwal pelajaran kelas akan tampil di sini setelah diunggah oleh pengelola."
        />
      )}
    </section>
  );
}
