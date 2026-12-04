-- ==============================================================================
-- SIẾT CHẶT BẢO MẬT SUPABASE (RLS + PRIVATE STORAGE + KEEP-ALIVE PING)
-- Chạy script này 1 lần trong Supabase Dashboard -> SQL Editor
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. HÀM KEEP-ALIVE PING AN TOÀN (Dùng cho GitHub Actions chạy mỗi 3 ngày/lần)
-- Chỉ trả về thời gian UTC hiện tại, KHÔNG lộ bất kỳ dữ liệu nhân sự nào.
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 2. TỰ ĐỘNG GÁN created_by = auth.uid() KHI TẠO NHÂN SỰ MỚI (NẾU CHƯA TRUYỀN)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 3. SIẾT CHẶT ROW LEVEL SECURITY (RLS) - CHẶN HOÀN TOÀN QUYỀN ANON
-- Chỉ tài khoản đã đăng nhập (authenticated) mới được đọc/ghi dữ liệu nội bộ.
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

-- 3.1. Bảng profiles
DROP POLICY IF EXISTS "Xem profiles trong he thong" ON public.profiles;
DROP POLICY IF EXISTS "Cap nhat profile chinh chu" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated xem profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated cap nhat profile chinh chu" ON public.profiles;

CREATE POLICY "Authenticated xem profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

-- Người dùng chỉ được tự sửa profile của chính mình và không thể tự nâng role
CREATE POLICY "Authenticated cap nhat profile chinh chu"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
  auth.uid() = id
  AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
);

-- 3.2. Bảng employees
DROP POLICY IF EXISTS "Authenticated users toan quyen employees" ON public.employees;
DROP POLICY IF EXISTS "Toan quyen employees" ON public.employees;
DROP POLICY IF EXISTS "Authenticated quan ly employees" ON public.employees;

CREATE POLICY "Authenticated quan ly employees"
ON public.employees FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 3.3. Bảng projects
DROP POLICY IF EXISTS "Authenticated users toan quyen projects" ON public.projects;
DROP POLICY IF EXISTS "Toan quyen projects" ON public.projects;
DROP POLICY IF EXISTS "Authenticated quan ly projects" ON public.projects;

CREATE POLICY "Authenticated quan ly projects"
ON public.projects FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 3.4. Bảng purchase_orders
DROP POLICY IF EXISTS "Toan quyen purchase_orders" ON public.purchase_orders;
DROP POLICY IF EXISTS "Authenticated quan ly purchase_orders" ON public.purchase_orders;

CREATE POLICY "Authenticated quan ly purchase_orders"
ON public.purchase_orders FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 3.5. Bảng jobs
DROP POLICY IF EXISTS "Toan quyen jobs" ON public.jobs;
DROP POLICY IF EXISTS "Authenticated quan ly jobs" ON public.jobs;

CREATE POLICY "Authenticated quan ly jobs"
ON public.jobs FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 3.6. Khóa luôn các bảng legacy nếu vẫn còn tồn tại trong DB
DO $$
BEGIN
  IF to_regclass('public.cost_items') IS NOT NULL THEN
    ALTER TABLE public.cost_items ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Authenticated users toan quyen cost_items" ON public.cost_items;
    DROP POLICY IF EXISTS "Toan quyen cost_items" ON public.cost_items;
    DROP POLICY IF EXISTS "Authenticated quan ly cost_items" ON public.cost_items;
    CREATE POLICY "Authenticated quan ly cost_items"
    ON public.cost_items FOR ALL
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);
  END IF;

  IF to_regclass('public.payroll_settlements') IS NOT NULL THEN
    ALTER TABLE public.payroll_settlements ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Authenticated users toan quyen payroll_settlements" ON public.payroll_settlements;
    DROP POLICY IF EXISTS "Toan quyen payroll_settlements" ON public.payroll_settlements;
    DROP POLICY IF EXISTS "Authenticated quan ly payroll_settlements" ON public.payroll_settlements;
    CREATE POLICY "Authenticated quan ly payroll_settlements"
    ON public.payroll_settlements FOR ALL
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4. CHUYỂN STORAGE BUCKET employee-docs SANG PRIVATE (BẢO VỆ ẢNH CCCD & QR)
-- Chỉ user đã đăng nhập mới được tạo Signed URL để xem, upload, sửa hoặc xóa ảnh.
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-docs', 'employee-docs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Cho phep doc employee-docs public" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep authenticated users upload vao employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep upload vao employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep authenticated users update trong employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep update trong employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep authenticated users delete trong employee-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep delete trong employee-docs" ON storage.objects;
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

-- ------------------------------------------------------------------------------
-- 5. ĐẢM BẢO REALTIME ĐƯỢC BẬT CHO BẢNG employees, jobs, purchase_orders
-- ------------------------------------------------------------------------------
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
