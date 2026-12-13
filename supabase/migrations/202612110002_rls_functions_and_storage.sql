-- ============================================================================
-- CLASS TASK TRACKER — X ICP TKJ SMK TELKOM MALANG
-- Migration 002: Row Level Security (RLS), Auth RPCs & Storage Buckets
-- Safe & Idempotent (dapat dijalankan ulang tanpa menghapus data yang ada)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. FUNGSI OTORISASI & KEAMANAN (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role = 'SUPER_ADMIN'
  );
$$;

-- Menghitung status aktivasi Super Admin pertama tanpa membuka daftar admin ke publik
CREATE OR REPLACE FUNCTION public.get_auth_state()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_admins INTEGER;
BEGIN
  SELECT count(*)::INTEGER INTO total_admins FROM public.admin_profiles;
  RETURN jsonb_build_object(
    'admin_count', total_admins,
    'needs_bootstrap', (total_admins = 0)
  );
END;
$$;

-- Aktivasi Super Admin pertama (hanya dapat dipanggil saat admin_profiles kosong
-- dan pengguna sudah terautentikasi melalui Supabase Auth)
CREATE OR REPLACE FUNCTION public.bootstrap_first_super_admin(
  p_username TEXT,
  p_full_name TEXT
)
RETURNS public.admin_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_clean_username TEXT := lower(trim(coalesce(p_username, '')));
  v_clean_name TEXT := trim(coalesce(p_full_name, ''));
  v_result public.admin_profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi Supabase diperlukan sebelum aktivasi Super Admin.';
  END IF;

  IF v_clean_username !~ '^[a-z0-9_.-]{3,32}$' THEN
    RAISE EXCEPTION 'Username harus 3-32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).';
  END IF;

  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Nama lengkap minimal 2 karakter.';
  END IF;

  -- Kunci transaksi agar tidak ada race condition saat aktivasi pertama
  PERFORM pg_advisory_xact_lock(90421001);

  IF EXISTS (SELECT 1 FROM public.admin_profiles) THEN
    RAISE EXCEPTION 'Super Admin pertama sudah diaktivasi. Hubungi Super Admin untuk penambahan akun.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Akun Supabase Auth tidak ditemukan.';
  END IF;

  INSERT INTO public.admin_profiles (
    id, username, email, full_name, role, is_active, last_login_at, created_by
  ) VALUES (
    v_uid, v_clean_username, lower(v_email), v_clean_name, 'SUPER_ADMIN', true, now(), v_uid
  )
  RETURNING * INTO v_result;

  INSERT INTO public.activity_logs (
    admin_id, admin_name, action, description
  ) VALUES (
    v_uid, v_clean_name, 'BOOTSTRAP_SUPER_ADMIN',
    format('Super Admin pertama (@%s) diaktivasi.', v_clean_username)
  );

  RETURN v_result;
END;
$$;

-- Pembuatan profil pengelola baru oleh Super Admin setelah user didaftarkan ke Supabase Auth
CREATE OR REPLACE FUNCTION public.create_admin_profile_by_super_admin(
  p_user_id UUID,
  p_username TEXT,
  p_email TEXT,
  p_full_name TEXT,
  p_role TEXT DEFAULT 'SECRETARY'
)
RETURNS public.admin_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_actor_name TEXT;
  v_clean_username TEXT := lower(trim(coalesce(p_username, '')));
  v_clean_email TEXT := lower(trim(coalesce(p_email, '')));
  v_clean_name TEXT := trim(coalesce(p_full_name, ''));
  v_result public.admin_profiles;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Akses ditolak. Hanya Super Admin yang dapat membuat akun pengelola.';
  END IF;

  IF p_role NOT IN ('SUPER_ADMIN', 'SECRETARY') THEN
    RAISE EXCEPTION 'Role tidak valid.';
  END IF;

  IF v_clean_username !~ '^[a-z0-9_.-]{3,32}$' THEN
    RAISE EXCEPTION 'Username harus 3-32 karakter (huruf, angka, ., _, -).';
  END IF;

  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Nama lengkap minimal 2 karakter.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Akun auth user tidak ditemukan.';
  END IF;

  SELECT full_name INTO v_actor_name FROM public.admin_profiles WHERE id = v_actor;

  INSERT INTO public.admin_profiles (
    id, username, email, full_name, role, is_active, created_by
  ) VALUES (
    p_user_id, v_clean_username, v_clean_email, v_clean_name, p_role, true, v_actor
  )
  RETURNING * INTO v_result;

  INSERT INTO public.activity_logs (
    admin_id, admin_name, action, description
  ) VALUES (
    v_actor, coalesce(v_actor_name, 'Super Admin'), 'CREATE_ADMIN',
    format('Membuat akun %s untuk %s (@%s).', p_role, v_clean_name, v_clean_username)
  );

  RETURN v_result;
END;
$$;

-- Mencatat waktu login terakhir secara aman tanpa membuka kolom sensitif
CREATE OR REPLACE FUNCTION public.record_admin_login()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.admin_profiles
  SET last_login_at = now()
  WHERE id = auth.uid() AND is_active = true;
END;
$$;

-- Mencegah sekretaris menaikkan role sendiri atau mengubah status aktif melalui UPDATE profil pribadi
CREATE OR REPLACE FUNCTION public.guard_admin_profile_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Hanya Super Admin yang dapat mengubah role, status aktif, atau identitas akun.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_admin_profile_update ON public.admin_profiles;
CREATE TRIGGER trg_guard_admin_profile_update
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_profile_update();

-- Berikan izin eksekusi RPC ke anon & authenticated sesuai kebutuhan
GRANT EXECUTE ON FUNCTION public.get_auth_state() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_super_admin(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_admin_profile_by_super_admin(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_login() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. AKTIFKAN ROW LEVEL SECURITY (RLS) DI SELURUH TABEL
-- ----------------------------------------------------------------------------
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_instructors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_exports ENABLE ROW LEVEL SECURITY;

-- Master data: dapat dibaca publik untuk dashboard, tidak dapat diubah lewat API klien
DROP POLICY IF EXISTS "students_public_select" ON public.students;
CREATE POLICY "students_public_select"
  ON public.students FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "teachers_public_select" ON public.teachers;
CREATE POLICY "teachers_public_select"
  ON public.teachers FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "subjects_public_select" ON public.subjects;
CREATE POLICY "subjects_public_select"
  ON public.subjects FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "subject_instructors_public_select" ON public.subject_instructors;
CREATE POLICY "subject_instructors_public_select"
  ON public.subject_instructors FOR SELECT
  TO anon, authenticated
  USING (true);

-- Admin Profiles: privat! Hanya pemilik profil sendiri atau Super Admin yang dapat melihat/mengubah
DROP POLICY IF EXISTS "admin_profiles_select_self_or_super" ON public.admin_profiles;
CREATE POLICY "admin_profiles_select_self_or_super"
  ON public.admin_profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "admin_profiles_update_self_or_super" ON public.admin_profiles;
CREATE POLICY "admin_profiles_update_self_or_super"
  ON public.admin_profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "admin_profiles_insert_super_only" ON public.admin_profiles;
CREATE POLICY "admin_profiles_insert_super_only"
  ON public.admin_profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

-- Tasks: dibaca publik untuk monitoring, dikelola hanya oleh admin aktif (Super Admin / Sekretaris)
DROP POLICY IF EXISTS "tasks_public_select" ON public.tasks;
CREATE POLICY "tasks_public_select"
  ON public.tasks FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "tasks_admin_insert" ON public.tasks;
CREATE POLICY "tasks_admin_insert"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "tasks_admin_update" ON public.tasks;
CREATE POLICY "tasks_admin_update"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "tasks_admin_delete" ON public.tasks;
CREATE POLICY "tasks_admin_delete"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- Task Statuses: dibaca publik, dikelola oleh admin aktif
DROP POLICY IF EXISTS "task_statuses_public_select" ON public.task_statuses;
CREATE POLICY "task_statuses_public_select"
  ON public.task_statuses FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "task_statuses_admin_insert" ON public.task_statuses;
CREATE POLICY "task_statuses_admin_insert"
  ON public.task_statuses FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "task_statuses_admin_update" ON public.task_statuses;
CREATE POLICY "task_statuses_admin_update"
  ON public.task_statuses FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "task_statuses_admin_delete" ON public.task_statuses;
CREATE POLICY "task_statuses_admin_delete"
  ON public.task_statuses FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- Activity Logs: privat untuk admin aktif (INSERT), hanya Super Admin dapat membaca (SELECT)
DROP POLICY IF EXISTS "activity_logs_super_admin_select" ON public.activity_logs;
CREATE POLICY "activity_logs_super_admin_select"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "activity_logs_admin_insert" ON public.activity_logs;
CREATE POLICY "activity_logs_admin_insert"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin() AND (admin_id IS NULL OR admin_id = auth.uid()));

-- Report Exports: privat untuk admin aktif (laporan PDF & backup database)
DROP POLICY IF EXISTS "report_exports_admin_select" ON public.report_exports;
CREATE POLICY "report_exports_admin_select"
  ON public.report_exports FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "report_exports_admin_insert" ON public.report_exports;
CREATE POLICY "report_exports_admin_insert"
  ON public.report_exports FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "report_exports_admin_delete" ON public.report_exports;
CREATE POLICY "report_exports_admin_delete"
  ON public.report_exports FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 3. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
--    - task-attachments : Public Read (materi tugas siswa), Admin Write/Delete
--    - profile-avatars  : Public Read (foto profil admin), Owner/Super Admin Write/Delete
--    - task-reports     : PRIVATE (laporan PDF & backup JSON), Admin-only via Signed URL
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'task-attachments',
    'task-attachments',
    true,
    5242880,
    ARRAY[
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  ),
  (
    'profile-avatars',
    'profile-avatars',
    true,
    2097152,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'task-reports',
    'task-reports',
    false,
    15728640,
    ARRAY['application/pdf', 'application/json']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Policies untuk bucket task-attachments
DROP POLICY IF EXISTS "task_attachments_public_read" ON storage.objects;
CREATE POLICY "task_attachments_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'task-attachments');

DROP POLICY IF EXISTS "task_attachments_admin_insert" ON storage.objects;
CREATE POLICY "task_attachments_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'task-attachments' AND public.is_active_admin());

DROP POLICY IF EXISTS "task_attachments_admin_update" ON storage.objects;
CREATE POLICY "task_attachments_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'task-attachments' AND public.is_active_admin())
  WITH CHECK (bucket_id = 'task-attachments' AND public.is_active_admin());

DROP POLICY IF EXISTS "task_attachments_admin_delete" ON storage.objects;
CREATE POLICY "task_attachments_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'task-attachments' AND public.is_active_admin());

-- Policies untuk bucket profile-avatars (hanya folder milik sendiri atau Super Admin)
DROP POLICY IF EXISTS "profile_avatars_public_read" ON storage.objects;
CREATE POLICY "profile_avatars_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'profile-avatars');

DROP POLICY IF EXISTS "profile_avatars_owner_insert" ON storage.objects;
CREATE POLICY "profile_avatars_owner_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND public.is_active_admin()
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_super_admin())
  );

DROP POLICY IF EXISTS "profile_avatars_owner_update" ON storage.objects;
CREATE POLICY "profile_avatars_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND public.is_active_admin()
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_super_admin())
  )
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND public.is_active_admin()
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_super_admin())
  );

DROP POLICY IF EXISTS "profile_avatars_owner_delete" ON storage.objects;
CREATE POLICY "profile_avatars_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND public.is_active_admin()
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_super_admin())
  );

-- Policies untuk bucket PRIVATE task-reports (hanya admin aktif, diakses lewat Signed URL)
DROP POLICY IF EXISTS "task_reports_admin_select" ON storage.objects;
CREATE POLICY "task_reports_admin_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'task-reports' AND public.is_active_admin());

DROP POLICY IF EXISTS "task_reports_admin_insert" ON storage.objects;
CREATE POLICY "task_reports_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'task-reports' AND public.is_active_admin());

DROP POLICY IF EXISTS "task_reports_admin_delete" ON storage.objects;
CREATE POLICY "task_reports_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'task-reports' AND public.is_active_admin());
