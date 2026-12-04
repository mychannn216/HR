-- ==============================================================================
-- FILE KHỞI TẠO TOÀN BỘ DATABASE SUPABASE (CHẠY 1 LẦN DUY NHẤT)
-- Bao gồm: Bảng dữ liệu + Trigger + Index + Bảo mật RLS + Kho ảnh Private + Realtime + Keep-Alive Ping
-- Cách dùng: Mở Supabase Dashboard -> SQL Editor -> New query -> Dán toàn bộ file này -> Bấm Run
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. BẢNG PROFILES (Liên kết 1-1 với auth.users của Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('accountant', 'leader')) DEFAULT 'leader',
  full_name TEXT,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'leader')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. BẢNG EMPLOYEES (Hồ sơ nhân sự)
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  dob DATE,
  phone VARCHAR(20),
  email TEXT,
  position TEXT,
  bank_account_no VARCHAR(50),
  bank_name VARCHAR(100),
  qr_code_url TEXT,
  id_card_no VARCHAR(30) UNIQUE,
  id_card_issue_place TEXT,
  id_card_issue_date DATE,
  id_card_expiry_date DATE,
  id_card_front_url TEXT,
  id_card_back_url TEXT,
  contract_start_date DATE,
  contract_end_date DATE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'inactive', 'probation')) DEFAULT 'active',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. BẢNG PROJECTS (Thông tin dự án)
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  leader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('planning', 'in_progress', 'completed', 'on_hold')) DEFAULT 'in_progress',
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. BẢNG PURCHASE_ORDERS (Đơn đặt hàng / Giao việc PO)
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_code VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status VARCHAR(20) NOT NULL CHECK (status IN ('draft', 'issued', 'paid')) DEFAULT 'issued',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. BẢNG JOBS (Công việc & Quyết toán)
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
  project_name TEXT,
  job_title TEXT NOT NULL,
  work_date DATE NOT NULL DEFAULT CURRENT_DATE,
  quantity NUMERIC(12, 2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_price NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  total_amount NUMERIC(15, 2) GENERATED ALWAYS AS (ROUND(quantity * unit_price, 2)) STORED,
  paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'Gói',
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'in_po', 'paid')) DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. INDEXES TỐI ƯU TRUY VẤN
CREATE INDEX IF NOT EXISTS idx_employees_created_at ON public.employees (created_at ASC);
CREATE INDEX IF NOT EXISTS idx_jobs_employee_work_date ON public.jobs (employee_id, work_date);
CREATE INDEX IF NOT EXISTS idx_jobs_work_date ON public.jobs (work_date);

-- 8. TRIGGERS TỰ ĐỘNG (updated_at & created_by)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'employees', 'projects', 'purchase_orders', 'jobs')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_updated_at ON public.%I', tbl);
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at()', tbl);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_employee_created_by()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_by IS NULL AND auth.uid() IS NOT NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_employees_set_created_by ON public.employees;
CREATE TRIGGER trg_employees_set_created_by
  BEFORE INSERT ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_employee_created_by();

-- 9. HÀM KEEP-ALIVE PING AN TOÀN (Cho GitHub Actions tự ping 3 ngày/lần)
CREATE OR REPLACE FUNCTION public.keep_alive_ping()
RETURNS TIMESTAMPTZ
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT timezone('utc'::text, now());
$$;

REVOKE ALL ON FUNCTION public.keep_alive_ping() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.keep_alive_ping() TO anon, authenticated;

-- 10. BẢO MẬT ROW LEVEL SECURITY (RLS) + CẤP QUYỀN BẢNG CHO AUTHENTICATED
-- Chặn hoàn toàn quyền bảng với anon, chỉ cấp quyền cho tài khoản đã đăng nhập (authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON TABLE public.profiles, public.employees, public.projects, public.purchase_orders, public.jobs FROM anon;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.employees, public.projects, public.purchase_orders, public.jobs TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated xem profiles" ON public.profiles;
CREATE POLICY "Authenticated xem profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated cap nhat profile chinh chu" ON public.profiles;
CREATE POLICY "Authenticated cap nhat profile chinh chu"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
  auth.uid() = id
  AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
);

DROP POLICY IF EXISTS "Authenticated quan ly employees" ON public.employees;
CREATE POLICY "Authenticated quan ly employees"
ON public.employees FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated quan ly projects" ON public.projects;
CREATE POLICY "Authenticated quan ly projects"
ON public.projects FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated quan ly purchase_orders" ON public.purchase_orders;
CREATE POLICY "Authenticated quan ly purchase_orders"
ON public.purchase_orders FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated quan ly jobs" ON public.jobs;
CREATE POLICY "Authenticated quan ly jobs"
ON public.jobs FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 11. KHO LƯU ẢNH PRIVATE: employee-docs (CCCD 2 mặt & Mã QR)
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-docs', 'employee-docs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Authenticated doc employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated cap nhat employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated xoa employee-docs" ON storage.objects;

CREATE POLICY "Authenticated doc employee-docs"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'employee-docs' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated upload employee-docs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'employee-docs' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated cap nhat employee-docs"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'employee-docs' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated xoa employee-docs"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'employee-docs' AND auth.uid() IS NOT NULL);

-- 12. KÍCH HOẠT REALTIME CHO BẢNG employees, jobs, purchase_orders
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'employees'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.employees;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'jobs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.jobs;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'purchase_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.purchase_orders;
  END IF;
END;
$$;

ALTER TABLE public.employees REPLICA IDENTITY FULL;
ALTER TABLE public.jobs REPLICA IDENTITY FULL;
ALTER TABLE public.purchase_orders REPLICA IDENTITY FULL;
