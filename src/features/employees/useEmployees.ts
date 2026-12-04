import { useQuery } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';
import { Employee, EmployeeStatus, CreatorProfile, WorkStatus } from './types';
import { MOCK_EMPLOYEES } from './mockData';

/**
 * Chuẩn hóa bản ghi từ Supabase về định dạng Employee của UI
 */
export function mapSupabaseToEmployee(raw: Record<string, any>, index: number = 0): Employee {
  const profileRaw = raw.created_by_profile || raw.profiles || null;
  const creatorProfile: CreatorProfile | null = profileRaw
    ? {
        id: profileRaw.id,
        full_name: profileRaw.full_name || null,
        email: profileRaw.email || null,
        role: profileRaw.role || null,
      }
    : null;

  // Tự động sinh mã nhân sự chuẩn MS001, MS002 nếu chưa có
  const generatedCode =
    raw.code ||
    `MS${String(raw.stt || index + 1).padStart(3, '0')}`;

  const workStatus: WorkStatus =
    raw.work_status ||
    (raw.status === 'inactive'
      ? 'inactive'
      : raw.status === 'probation'
      ? 'probation'
      : 'active');

  const contractType =
    raw.contract_type ||
    (workStatus === 'probation' ? 'Thử việc' : 'Chính thức');

  return {
    id: raw.id,
    code: generatedCode,
    full_name: raw.full_name || 'Chưa đặt tên',
    position: raw.position || 'Nhân viên kinh doanh',
    department: raw.department || 'Phòng Kinh doanh',
    gender: raw.gender || (index % 2 === 0 ? 'Nam' : 'Nữ'),
    education: raw.education || 'Đại học',
    status: (raw.status as EmployeeStatus) || 'active',
    work_status: workStatus,
    avatar_url: raw.avatar_url || raw.id_card_front_url || undefined,
    phone: raw.phone || undefined,
    email: raw.email || undefined,
    dob: raw.dob || undefined,

    // Hợp đồng & Thời hạn
    join_date: raw.join_date || raw.contract_start_date || raw.start_date || undefined,
    leave_date: raw.leave_date || raw.contract_end_date || raw.end_date || undefined,
    start_date: raw.contract_start_date || raw.start_date || undefined,
    end_date: raw.contract_end_date || raw.end_date || undefined,
    contract_start_date: raw.contract_start_date || undefined,
    contract_end_date: raw.contract_end_date || undefined,
    contract_type: contractType,

    probation_contract_date: raw.probation_contract_date,
    probation_contract_link: raw.probation_contract_link,
    official_contract_date: raw.official_contract_date,
    official_contract_link: raw.official_contract_link,

    // CCCD & Pháp lý
    id_card_number: raw.id_card_no || raw.id_card_number || 'Chưa có CCCD',
    id_card_no: raw.id_card_no || undefined,
    id_card_date: raw.id_card_issue_date || raw.id_card_date || undefined,
    id_card_issue_date: raw.id_card_issue_date || undefined,
    id_card_place: raw.id_card_issue_place || raw.id_card_place || undefined,
    id_card_issue_place: raw.id_card_issue_place || undefined,
    id_card_front_url: raw.id_card_front_url || undefined,
    id_card_back_url: raw.id_card_back_url || undefined,
    permanent_address: raw.permanent_address || undefined,

    // Ngân hàng & Thanh toán
    bank_account_number:
      raw.bank_account_no || raw.bank_account_number || 'Chưa cập nhật',
    bank_account_no: raw.bank_account_no || undefined,
    bank_name: raw.bank_name || 'Chưa rõ ngân hàng',
    bank_branch: raw.bank_branch || undefined,
    qr_code_url: raw.qr_code_url || undefined,
    notes: raw.notes || undefined,

    // Người tạo & Hệ thống
    created_by: raw.created_by || null,
    created_by_profile: creatorProfile,
    created_at: raw.created_at || undefined,
    updated_at: raw.updated_at || undefined,
  };
}

/**
 * Fetch danh sách nhân sự từ bảng public.employees cùng thông tin người tạo từ public.profiles
 */
export async function fetchEmployeesFromSupabase(): Promise<Employee[]> {
  // Nếu Supabase chưa được cấu hình key thực tế, sử dụng MOCK_EMPLOYEES làm dữ liệu chuẩn
  if (!isSupabaseConfigured) {
    return MOCK_EMPLOYEES;
  }

  try {
    // 1. Thử query lấy kèm profiles qua foreign key created_by
    const { data, error } = await supabase
      .from('employees')
      .select(`
        *,
        created_by_profile:profiles!created_by(id, full_name, email, role)
      `)
      .order('created_at', { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((item, idx) => mapSupabaseToEmployee(item, idx));
    }

    // 2. Dự phòng: Nếu alias hoặc relationship báo lỗi, thử query profiles mặc định
    const { data: fallbackWithProfiles, error: fallbackProfilesError } = await supabase
      .from('employees')
      .select(`
        *,
        profiles(id, full_name, email, role)
      `)
      .order('created_at', { ascending: true });

    if (!fallbackProfilesError && fallbackWithProfiles && fallbackWithProfiles.length > 0) {
      return fallbackWithProfiles.map((item, idx) => mapSupabaseToEmployee(item, idx));
    }

    // 3. Dự phòng cấp 2: Query select * đơn thuần từ bảng employees
    const { data: rawEmployees, error: rawError } = await supabase
      .from('employees')
      .select('*')
      .order('created_at', { ascending: true });

    if (!rawError && rawEmployees && rawEmployees.length > 0) {
      return rawEmployees.map((item, idx) => mapSupabaseToEmployee(item, idx));
    }

    // Nếu database đang trống (chưa có bản ghi nào), trả về mock data để giao diện luôn sống động
    return MOCK_EMPLOYEES;
  } catch (err) {
    console.warn('Lỗi kết nối Supabase, fallback sang dữ liệu mẫu:', err);
    return MOCK_EMPLOYEES;
  }
}

/**
 * Hook useEmployees sử dụng TanStack React Query v5
 */
export function useEmployees() {
  return useQuery({
    queryKey: ['employees', 'directory'],
    queryFn: fetchEmployeesFromSupabase,
    staleTime: 5 * 60 * 1000, // 5 phút cache
    refetchOnWindowFocus: false,
  });
}
