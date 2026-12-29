import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Pencil, Search, Users, X } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonGrid, SkeletonSection } from '../../components/ui/Skeleton';
import type { TeacherRecord } from '../../types';
import { databaseRepository } from '../../services/database';

interface Props { isAdmin: boolean; onSuccess: (message: string) => void; onError: (message: string) => void }

export function TeachersPage({ isAdmin, onSuccess, onError }: Props) {
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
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
      const list = await databaseRepository.getTeachers(isAdmin);
      if (isMountedRef.current) setTeachers(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Data guru belum dapat dimuat.';
      if (isMountedRef.current) setError(msg);
      onErrorRef.current(msg);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [isAdmin]);
  useEffect(() => { void load(); }, [load]);
  const visible = useMemo(() => teachers.filter((t) => t.name.toLowerCase().includes(query.toLowerCase())), [teachers, query]);
  const beginEdit = (teacher?: TeacherRecord) => { setEditing(teacher || null); setName(teacher?.name || ''); setPhone(teacher?.whatsapp || ''); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true);
    try { await databaseRepository.saveTeacher({ teacherId: editing?.teacherId, name, whatsapp: phone, isPersonal: editing?.isPersonal ?? true }); await load(); beginEdit(); onSuccess('Data guru tersimpan.'); }
    catch (err) { onError(err instanceof Error ? err.message : 'Data guru gagal disimpan.'); }
    finally { setSaving(false); }
  };
  const archive = async (teacher: TeacherRecord) => {
    if (!window.confirm(`Arsipkan ${teacher.name}? Riwayat tugas akan tetap tersimpan.`)) return;
    try { await databaseRepository.archiveTeacher(teacher.teacherId); await load(); onSuccess('Guru diarsipkan.'); }
    catch (err) { onError(err instanceof Error ? err.message : 'Guru gagal diarsipkan.'); }
  };
  const copy = async (teacher: TeacherRecord) => { await navigator.clipboard.writeText(teacher.whatsapp); setCopied(teacher.teacherId); window.setTimeout(() => setCopied(''), 1500); };
  const wa = (phoneNumber: string) => `https://wa.me/${phoneNumber.replace(/\D/g, '')}`;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">List Guru</h1><p className="mt-1 text-sm text-neutral-500">Kontak dan pengajar mata pelajaran.</p></div>
      <label className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari guru" className="rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-neutral-700 dark:bg-neutral-900"/></label></div>
    {isAdmin && <form onSubmit={save} className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-[1fr_1fr_auto] dark:border-neutral-800 dark:bg-neutral-900">
      <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama guru" className="rounded-lg border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"/>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp internasional, mis. +628..." className="rounded-lg border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"/>
      <div className="flex gap-2"><button disabled={saving} className="rounded-lg bg-[#D71920] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Menyimpan…' : editing ? 'Simpan' : 'Tambah Guru'}</button>{editing && <button type="button" onClick={() => beginEdit()} className="rounded-lg border px-3 dark:border-neutral-700" aria-label="Batal"><X className="h-4 w-4"/></button>}</div>
    </form>}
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
        description={teachers.length ? 'Coba kata kunci pencarian lain.' : 'Daftar guru pengajar akan tampil di sini setelah ditambahkan.'}
      />
    ) : (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map((teacher) => <article key={teacher.teacherId} className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{teacher.name}</h2><p className="mt-1 text-xs text-neutral-500">{teacher.isPersonal ? 'Guru' : 'Peran pengajar'}{!teacher.isActive ? ' · Diarsipkan' : ''}</p></div>{isAdmin && teacher.isActive && <button onClick={() => beginEdit(teacher)} className="rounded p-2 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Edit guru"><Pencil className="h-4 w-4"/></button>}</div>
        <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-300">{teacher.whatsapp || 'Nomor belum ditambahkan'}</p>
        <div className="mt-3 flex flex-wrap gap-2">{teacher.whatsapp && <><a href={wa(teacher.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white"><MessageCircle className="h-3.5 w-3.5"/>WhatsApp</a><button onClick={() => copy(teacher)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs dark:border-neutral-700">{copied === teacher.teacherId ? <Check className="h-3.5 w-3.5"/> : <Copy className="h-3.5 w-3.5"/>}{copied === teacher.teacherId ? 'Tersalin' : 'Salin nomor'}</button></>}{isAdmin && teacher.isActive && <button onClick={() => archive(teacher)} className="rounded-lg border px-3 py-2 text-xs dark:border-neutral-700">Arsipkan</button>}</div>
      </article>)}</div>
    )}
  </div>;
}
