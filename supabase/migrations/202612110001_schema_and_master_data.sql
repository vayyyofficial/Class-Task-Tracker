-- ============================================================================
-- CLASS TASK TRACKER — X ICP TKJ SMK TELKOM MALANG
-- Migration 001: PostgreSQL Schema, Indexes, Triggers & Official Master Data
-- Safe & Idempotent (dapat dijalankan ulang tanpa menghapus data yang ada)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. FUNGSI TRIGGER UPDATED_AT OTOMATIS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABEL MASTER DATA (READ-ONLY UNTUK PUBLIK, DIKELOLA VIA MIGRASI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
  student_id TEXT PRIMARY KEY,
  student_number INTEGER NOT NULL UNIQUE CHECK (student_number > 0),
  full_name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teachers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_personal BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subject_instructors (
  subject_id TEXT NOT NULL REFERENCES public.subjects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES public.teachers(id) ON UPDATE CASCADE ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, teacher_id)
);

-- ----------------------------------------------------------------------------
-- 3. TABEL PROFIL PENGELOLA (TERHUBUNG KE SUPABASE AUTH `auth.users`)
--    Catatan Keamanan: Password TIDAK PERNAH disimpan di tabel ini.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-zA-Z0-9_.-]{3,32}$'),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  role TEXT NOT NULL DEFAULT 'SECRETARY' CHECK (role IN ('SUPER_ADMIN', 'SECRETARY')),
  avatar_url TEXT NOT NULL DEFAULT '',
  avatar_path TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. TABEL TUGAS & CHECKLIST KETUNTASAN SISWA
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tasks (
  task_id TEXT PRIMARY KEY DEFAULT ('TSK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  subject_id TEXT NOT NULL REFERENCES public.subjects(id) ON UPDATE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES public.teachers(id) ON UPDATE CASCADE,
  description TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  attachment_url TEXT NOT NULL DEFAULT '',
  attachment_path TEXT NOT NULL DEFAULT '',
  attachment_name TEXT NOT NULL DEFAULT '',
  deadline TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Archived')),
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.task_statuses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES public.tasks(task_id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.students(student_id) ON UPDATE CASCADE,
  completion_status TEXT NOT NULL DEFAULT 'Pending' CHECK (completion_status IN ('Pending', 'Completed')),
  completed_at TIMESTAMPTZ,
  marked_by TEXT NOT NULL DEFAULT '',
  marked_by_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (task_id, student_id)
);

-- ----------------------------------------------------------------------------
-- 5. TABEL ACTIVITY LOG & RIWAYAT EKSPOR LAPORAN PDF / BACKUP
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
  log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  admin_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  task_id TEXT NOT NULL DEFAULT '',
  student_id TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.report_exports (
  export_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  export_type TEXT NOT NULL CHECK (export_type IN ('TASK_PDF', 'ALL_TASKS_PDF', 'DATABASE_BACKUP')),
  task_id TEXT REFERENCES public.tasks(task_id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'task-reports',
  storage_path TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. INDEXING UNTUK PERFORMA QUERY
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_students_active_number ON public.students (is_active, student_number);
CREATE INDEX IF NOT EXISTS idx_admin_profiles_role_active ON public.admin_profiles (role, is_active);
CREATE INDEX IF NOT EXISTS idx_tasks_status_deadline ON public.tasks (status, deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_subject_id ON public.tasks (subject_id);
CREATE INDEX IF NOT EXISTS idx_tasks_teacher_id ON public.tasks (teacher_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON public.tasks (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_statuses_task_id ON public.task_statuses (task_id);
CREATE INDEX IF NOT EXISTS idx_task_statuses_student_id ON public.task_statuses (student_id);
CREATE INDEX IF NOT EXISTS idx_task_statuses_completion ON public.task_statuses (task_id, completion_status);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON public.activity_logs (action);
CREATE INDEX IF NOT EXISTS idx_report_exports_created_at ON public.report_exports (created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. TRIGGER UPDATED_AT PADA TABEL UTAMA
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_teachers_updated_at ON public.teachers;
CREATE TRIGGER trg_teachers_updated_at
  BEFORE UPDATE ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_subjects_updated_at ON public.subjects;
CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_admin_profiles_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_task_statuses_updated_at ON public.task_statuses;
CREATE TRIGGER trg_task_statuses_updated_at
  BEFORE UPDATE ON public.task_statuses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. SEED MASTER DATA RESMI X ICP TKJ SMK TELKOM MALANG (IDEMPOTENT)
--    26 Siswa Resmi, 15 Guru Personal + 2 Peran Pengajar, 18 Mata Pelajaran
-- ----------------------------------------------------------------------------
INSERT INTO public.students (student_id, student_number, full_name, is_active) VALUES
  ('STD-ABIMANYU-PUTRA-PRIANDANA', 1, 'ABIMANYU PUTRA PRIANDANA', true),
  ('STD-ACHMAD-YANUAR-FAIRUZZI', 2, 'ACHMAD YANUAR FAIRUZZI', true),
  ('STD-AHMAD-YUSUF-MAULANA', 3, 'AHMAD YUSUF MAULANA', true),
  ('STD-AISYAHRAINA-ZALUF-FIRDAUSY', 4, 'AISYAHRAINA ZALUF FIRDAUSY', true),
  ('STD-ALANA-MAHIRA-HADI', 5, 'ALANA MAHIRA HADI', true),
  ('STD-BALAKOSHA-WAHYA-PIRATHA', 6, 'BALAKOSHA WAHYA PIRATHA', true),
  ('STD-CHRISTOPHER-ADRIAN', 7, 'CHRISTOPHER ADRIAN', true),
  ('STD-DYKSA-ARTHA-DEVASYA', 8, 'DYKSA ARTHA DEVASYA', true),
  ('STD-EL-JALALUDDIN-RUMI', 9, 'EL JALALUDDIN RUMI', true),
  ('STD-FAHMI-MAULANA-FIRDAUS', 10, 'FAHMI MAULANA FIRDAUS', true),
  ('STD-JAVIER-RADITHYA-ALVRIYANTO', 11, 'JAVIER RADITHYA ALVRIYANTO', true),
  ('STD-JYO-GHADI-SUTALAKSONO', 12, 'JYO GHADI SUTALAKSONO', true),
  ('STD-KEANU-AZKA-EVANO', 13, 'KEANU AZKA EVANO', true),
  ('STD-MOHAMMAD-AZZAM-ABYNOVIC-HIDAYAT', 14, 'MOHAMMAD AZZAM ABYNOVIC HIDAYAT', true),
  ('STD-MOHAMMAD-BARRA-REFFAYA-SUSANTO', 15, 'MOHAMMAD BARRA REFFAYA SUSANTO', true),
  ('STD-MUCHAMMAD-YUSUF-IBRAHIM-FIRDAUS', 16, 'MUCHAMMAD YUSUF IBRAHIM FIRDAUS', true),
  ('STD-MUHAMMAD-DIAZ-AL-HAIDAR', 17, 'MUHAMMAD DIAZ AL-HAIDAR', true),
  ('STD-MUHAMMAD-GHATHFAN-RAVIANSYAH', 18, 'MUHAMMAD GHATHFAN RAVIANSYAH', true),
  ('STD-MUHAMMAD-SALMAN-AL-FARIZI', 19, 'MUHAMMAD SALMAN AL FARIZI', true),
  ('STD-NADA-ARRAZZAQU-PUTRI-PUSPITA-DARMAWAN', 20, 'NADA ARRAZZAQU PUTRI PUSPITA DARMAWAN', true),
  ('STD-RASHDAN-GHIFFARY-ALTAIR', 21, 'RASHDAN GHIFFARY ALTAIR', true),
  ('STD-RIZAL-JIDAN-AL-HAFIDZ', 22, 'RIZAL JIDAN AL HAFIDZ', true),
  ('STD-SITI-AMALIYAH-HASANAH', 23, 'SITI AMALIYAH HASANAH', true),
  ('STD-STEFANIA-ANDREA-SINGGIH', 24, 'STEFANIA ANDREA SINGGIH', true),
  ('STD-WILLIE-SETIA-BHAGASKARA', 25, 'WILLIE SETIA BHAGASKARA', true),
  ('STD-XAVIER-VERRILL-ABDILLAH-HERMAWANSYAH', 26, 'XAVIER VERRILL ABDILLAH HERMAWANSYAH', true)
ON CONFLICT (student_id) DO UPDATE SET
  student_number = EXCLUDED.student_number,
  full_name = EXCLUDED.full_name,
  is_active = EXCLUDED.is_active;

INSERT INTO public.teachers (id, name, is_personal) VALUES
  ('TCH-YANIKO', 'YANIKO DIMAS YOGO PRASETYO', true),
  ('TCH-TITO', 'TITO TRI PRABOWO', true),
  ('TCH-DIAUR', 'DIAUR RAHMAN', true),
  ('TCH-CHUSNUL', 'SRI CHUSNUL HANIYAH', true),
  ('TCH-GUNTUR', 'GUNTUR ADI PUTRA', true),
  ('TCH-KUSNI', 'MUH. KUSNI MUBAROK, M.Pd.', true),
  ('TCH-LAILI', 'LAILI ENDAR ROHMAH, M.Pd.', true),
  ('TCH-MUNIF', 'MOHAMAD MUNIF', true),
  ('TCH-RAHARDIYAN', 'RAHARDIYAN ANDZIKRIADI', true),
  ('TCH-CATRA', 'EKA CATRA ANANDA GUNA SUPROBO, S.Pd.', true),
  ('TCH-FIRMAN', 'FIRMAN HADI AMRULLAH Z', true),
  ('TCH-RENDI', 'RENDI LUSBI ANTORO', true),
  ('TCH-ROFIQUT', 'ROFIQUT THORIQ', true),
  ('TCH-AZARIA', 'AZARIA CIRAYUH, S.Pd.', true),
  ('TCH-PERWITASARI', 'PERWITASARI LALA DAYANTI', true),
  ('ROLE-MUHAFIDZ', 'Muhafidz', false),
  ('ROLE-CAREER-ADVISOR', 'Career Advisor', false)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  is_personal = EXCLUDED.is_personal;

INSERT INTO public.subjects (id, code, name) VALUES
  ('SUB-DTJKT', 'DTJKT', 'Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi'),
  ('SUB-IPAS', 'IPAS', 'Projek Ilmu Pengetahuan Alam dan Sosial'),
  ('SUB-TAHFIDZ', 'TAHFIDZ', 'Tahfidz X'),
  ('SUB-SEJ', 'SEJ', 'Sejarah'),
  ('SUB-CA', 'CA', 'Pendampingan CA'),
  ('SUB-ESP', 'ESP', 'ESP'),
  ('SUB-PP', 'PP', 'Pendidikan Pancasila'),
  ('SUB-PAI', 'PAI', 'Pendidikan Agama Islam dan Budi Pekerti'),
  ('SUB-BIND', 'BIND', 'Bahasa Indonesia'),
  ('SUB-SB', 'SB', 'Seni Budaya'),
  ('SUB-INF', 'INF', 'Informatika'),
  ('SUB-NUM', 'NUM', 'Numerasi'),
  ('SUB-PJOK', 'PJOK', 'Pendidikan Jasmani, Olah Raga dan Kesehatan'),
  ('SUB-BING', 'BING', 'Bahasa Inggris'),
  ('SUB-KKA', 'KKA', 'Koding dan Kecerdasan Artifisial'),
  ('SUB-BJAWA', 'BJAWA', 'Muatan Lokal: Bahasa Jawa'),
  ('SUB-BK', 'BK', 'Bimbingan Konseling'),
  ('SUB-MTK', 'MTK', 'Matematika')
ON CONFLICT (id) DO UPDATE SET
  code = EXCLUDED.code,
  name = EXCLUDED.name;

INSERT INTO public.subject_instructors (subject_id, teacher_id) VALUES
  ('SUB-DTJKT', 'TCH-YANIKO'),
  ('SUB-DTJKT', 'TCH-TITO'),
  ('SUB-IPAS', 'TCH-DIAUR'),
  ('SUB-IPAS', 'TCH-CHUSNUL'),
  ('SUB-TAHFIDZ', 'ROLE-MUHAFIDZ'),
  ('SUB-SEJ', 'TCH-GUNTUR'),
  ('SUB-CA', 'ROLE-CAREER-ADVISOR'),
  ('SUB-ESP', 'TCH-KUSNI'),
  ('SUB-PP', 'TCH-LAILI'),
  ('SUB-PAI', 'TCH-MUNIF'),
  ('SUB-BIND', 'TCH-RAHARDIYAN'),
  ('SUB-SB', 'TCH-CATRA'),
  ('SUB-INF', 'TCH-FIRMAN'),
  ('SUB-NUM', 'TCH-RENDI'),
  ('SUB-PJOK', 'TCH-ROFIQUT'),
  ('SUB-BING', 'TCH-KUSNI'),
  ('SUB-KKA', 'TCH-YANIKO'),
  ('SUB-BJAWA', 'TCH-AZARIA'),
  ('SUB-BK', 'TCH-PERWITASARI'),
  ('SUB-MTK', 'TCH-RENDI')
ON CONFLICT (subject_id, teacher_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. AKTIFKAN SUPABASE REALTIME UNTUK TASKS & CHECKLIST SISWA
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.task_statuses;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
