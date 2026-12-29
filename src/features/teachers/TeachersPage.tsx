import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Copy, MessageCircle, Pencil, Phone, Search, Users, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonGrid, SkeletonSection } from '../../components/ui/Skeleton';
import type { SubjectRecord, TeacherRecord } from '../../types';
import { databaseRepository } from '../../services/database';

interface Props {
  isAdmin: boolean;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

function getTeacherInitials(name: string): string {
  const cleaned = name
    .replace(/,\s*(S\.Pd\.|M\.Pd\.|S\.Kom\.|M\.Kom\.)$/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function TeachersPage({ isAdmin, onSuccess, onError }: Props) {
  const prefersReducedMotion = useReducedMotion();
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<TeacherRecord | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState('');

  const isMountedRef = useRef(true);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [teacherList, subjectList] = await Promise.all([
        databaseRepository.getTeachers(isAdmin),
        databaseRepository.getSubjects(isAdmin).catch(() => [] as SubjectRecord[]),
      ]);
      if (!isMountedRef.current) return;
      setTeachers(teacherList);
      setSubjects(subjectList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Data guru belum dapat dimuat.';
      if (isMountedRef.current) setError(msg);
      onErrorRef.current(msg);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const subjectsByTeacherId = useMemo(() => {
    const map = new Map<string, SubjectRecord[]>();
    for (const sub of subjects) {
      if (!sub.isActive) continue;
      for (const tid of sub.teacherIds) {
        const current = map.get(tid) || [];
        current.push(sub);
        map.set(tid, current);
      }
    }
    return map;
  }, [subjects]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teachers.filter((t) => {
      // Sembunyikan Career Advisor dari daftar guru publik tanpa menghapus dari master database
      if (
        !isAdmin &&
        (t.teacherId === 'ROLE-CAREER-ADVISOR' || t.name.trim().toLowerCase() === 'career advisor')
      ) {
        return false;
      }
      if (!q) return true;
      const taughtSubjects = subjectsByTeacherId.get(t.teacherId) || [];
      const matchesSubject = taughtSubjects.some(
        (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
      );
      return t.name.toLowerCase().includes(q) || matchesSubject;
    });
  }, [teachers, isAdmin, query, subjectsByTeacherId]);

  const beginEdit = (teacher?: TeacherRecord) => {
    setEditing(teacher || null);
    setName(teacher?.name || '');
    setPhone(teacher?.whatsapp || '');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await databaseRepository.saveTeacher({
        teacherId: editing?.teacherId,
        name,
        whatsapp: phone,
        isPersonal: editing?.isPersonal ?? true,
      });
      await load();
      beginEdit();
      onSuccess('Data guru tersimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Data guru gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const archive = async (teacher: TeacherRecord) => {
    if (!window.confirm(`Arsipkan ${teacher.name}? Riwayat tugas akan tetap tersimpan.`)) return;
    try {
      await databaseRepository.archiveTeacher(teacher.teacherId);
      await load();
      onSuccess('Guru diarsipkan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Guru gagal diarsipkan.');
    }
  };

  const copy = async (teacher: TeacherRecord) => {
    await navigator.clipboard.writeText(teacher.whatsapp);
    setCopied(teacher.teacherId);
    window.setTimeout(() => setCopied(''), 1500);
  };

  const wa = (phoneNumber: string) => `https://wa.me/${phoneNumber.replace(/\D/g, '')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#171717] dark:text-white">
            List Guru
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Daftar guru pengajar beserta mata pelajaran dan kontak WhatsApp resmi.
          </p>
        </div>

        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari guru atau mapel..."
            className="w-full rounded-lg border border-[#E5E5E5] bg-white py-2 pr-3 pl-9 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:focus:border-[#EF4444]"
          />
        </label>
      </div>

      {isAdmin && (
        <form
          onSubmit={save}
          className="grid gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 sm:grid-cols-[1fr_1fr_auto] dark:border-[#333333] dark:bg-[#222222]"
        >
          <input
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama guru"
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp internasional, mis. +628..."
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#D71920] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:focus:border-[#EF4444]"
          />
          <div className="flex gap-2">
            <button
              disabled={saving}
              className="rounded-lg bg-[#D71920] px-4 py-2 text-sm font-medium text-white hover:bg-[#B5121B] disabled:opacity-50 dark:bg-[#EF4444] dark:hover:bg-[#B91C1C]"
            >
              {saving ? 'Menyimpan…' : editing ? 'Simpan' : 'Tambah Guru'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => beginEdit()}
                className="rounded-lg border border-[#E5E5E5] px-3 text-[#737373] hover:bg-[#F7F7F8] dark:border-[#333333] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B]"
                aria-label="Batal"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>
      )}

      {loading && teachers.length === 0 ? (
        <SkeletonSection label="Memuat daftar guru...">
          <SkeletonGrid count={6} />
        </SkeletonSection>
      ) : error && teachers.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={teachers.length ? 'Tidak ada guru yang cocok' : 'Data guru belum tersedia'}
          description={
            teachers.length
              ? 'Coba kata kunci pencarian lain.'
              : 'Daftar guru pengajar akan tampil di sini setelah ditambahkan.'
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((teacher, index) => {
            const taughtSubjects = subjectsByTeacherId.get(teacher.teacherId) || [];
            return (
              <motion.article
                key={teacher.teacherId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        duration: 0.28,
                        delay: Math.min(index, 12) * 0.065,
                        ease: [0.16, 1, 0.3, 1],
                      }
                }
                className="group flex flex-col justify-between rounded-xl border border-[#E5E5E5] bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D71920]/40 hover:shadow-md dark:border-[#333333] dark:bg-[#222222] dark:hover:border-[#EF4444]/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#D71920]/10 font-display text-sm font-bold text-[#D71920] ring-1 ring-[#D71920]/15 dark:bg-[#EF4444]/15 dark:text-[#EF4444] dark:ring-[#EF4444]/20">
                        {getTeacherInitials(teacher.name)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-sm font-bold text-[#171717] dark:text-white">
                          {teacher.name}
                        </h2>
                        <span className="mt-1 inline-flex items-center rounded-full bg-[#F7F7F8] px-2 py-0.5 text-[11px] font-medium text-[#737373] dark:bg-[#1B1B1B] dark:text-[#A3A3A3]">
                          {teacher.isPersonal ? 'Guru Pengajar' : 'Peran Pengajar'}
                          {!teacher.isActive ? ' · Diarsipkan' : ''}
                        </span>
                      </div>
                    </div>

                    {isAdmin && teacher.isActive && (
                      <button
                        type="button"
                        onClick={() => beginEdit(teacher)}
                        className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B] dark:hover:text-white"
                        aria-label="Edit guru"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Mata pelajaran yang diajar */}
                  <div className="mt-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#737373] dark:text-[#A3A3A3]">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      <span>Mata Pelajaran</span>
                    </div>
                    {taughtSubjects.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {taughtSubjects.map((sub) => (
                          <span
                            key={sub.subjectId}
                            title={sub.name}
                            className="inline-flex items-center rounded-md border border-[#E5E5E5] bg-[#F7F7F8] px-2 py-0.5 text-[11px] font-medium text-[#171717] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white"
                          >
                            {sub.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-[#737373] dark:text-[#A3A3A3]">
                        Mata pelajaran belum ditautkan
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-[#E5E5E5]/70 pt-3.5 dark:border-[#333333]">
                  <p className="flex items-center gap-1.5 font-mono text-xs text-[#737373] dark:text-[#A3A3A3]">
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{teacher.whatsapp || 'Nomor belum ditambahkan'}</span>
                  </p>

                  {(teacher.whatsapp || (isAdmin && teacher.isActive)) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {teacher.whatsapp && (
                        <>
                          <a
                            href={wa(teacher.whatsapp)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => void copy(teacher)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
                          >
                            {copied === teacher.teacherId ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copied === teacher.teacherId ? 'Tersalin' : 'Salin'}
                          </button>
                        </>
                      )}
                      {isAdmin && teacher.isActive && (
                        <button
                          type="button"
                          onClick={() => void archive(teacher)}
                          className="rounded-lg border border-[#E5E5E5] px-3 py-1.5 text-xs font-medium text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:border-[#333333] dark:text-[#A3A3A3] dark:hover:bg-[#1B1B1B] dark:hover:text-white"
                        >
                          Arsipkan
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
