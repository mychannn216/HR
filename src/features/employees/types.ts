export type EmployeeStatus = 'active' | 'probation' | 'inactive';
export type WorkStatus = 'active' | 'inactive' | 'maternity' | 'probation';

export interface CreatorProfile {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
}

export interface Employee {
  id: string;
  code?: string; // Mã nhân sự: MS001, MS002...
  full_name: string;
  position: string;
  department?: string;
  status: EmployeeStatus;
  work_status?: WorkStatus; // Đang làm | Đã nghỉ việc | Nghỉ thai sản
  avatar_url?: string;
  phone?: string;
  email?: string;
  dob?: string;
  gender?: 'Nam' | 'Nữ' | 'Khác';
  education?: string; // Đại học | Cao đẳng | Thạc sĩ | THPT

  // Hợp đồng & Thời gian làm việc
  start_date?: string;
  end_date?: string;
  join_date?: string; // Ngày vào làm / gia nhập
  leave_date?: string; // Ngày nghỉ việc (nếu có)
  contract_start_date?: string | null;
  contract_end_date?: string | null;
  contract_type?: string; // Chính thức | Thử việc | Học việc

  // Lịch sử / Chi tiết các hợp đồng
  probation_contract_date?: string;
  probation_contract_link?: string;
  official_contract_date?: string;
  official_contract_link?: string;

  // Thông tin pháp lý & CCCD
  id_card_number: string;
  id_card_no?: string | null;
  id_card_date?: string;
  id_card_issue_date?: string | null;
  id_card_place?: string;
  id_card_issue_place?: string | null;
  id_card_front_url?: string;
  id_card_back_url?: string;
  permanent_address?: string;

  // Ngân hàng & Thanh toán
  bank_account_number: string;
  bank_account_no?: string | null;
  bank_name: string;
  bank_branch?: string;
  qr_code_url?: string;
  notes?: string;

  // Thông tin hệ thống & Người tạo
  created_by?: string | null;
  created_by_profile?: CreatorProfile | null;
  created_at?: string;
  updated_at?: string;
}

export interface EmployeeFilterState {
  searchTerm: string;
  department: string;
  position: string;
  status: 'all' | EmployeeStatus;
}

export interface EmployeeStats {
  total: number;
  active: number;
  probation: number;
  inactive: number;
  maternity?: number;
}

/**
 * Tính nhóm tuổi từ ngày sinh
 */
export function getAgeGroup(dob?: string | null): string {
  if (!dob) return '-';
  const birthYear = new Date(dob).getFullYear();
  const currentYear = new Date().getFullYear();
  if (isNaN(birthYear)) return '-';
  const age = currentYear - birthYear;
  if (age < 25) return '<25';
  if (age <= 34) return '25-34';
  if (age <= 44) return '35-44';
  return '≥45';
}

/**
 * Tính thâm niên công tác từ ngày vào làm
 */
export function getSeniorityGroup(
  joinDate?: string | null,
  leaveDate?: string | null
): string {
  if (!joinDate) return '-';
  const start = new Date(joinDate).getTime();
  const end = leaveDate ? new Date(leaveDate).getTime() : Date.now();
  if (isNaN(start)) return '-';

  const years = (end - start) / (1000 * 60 * 60 * 24 * 365.25);
  if (years < 1) return '<1 năm';
  if (years <= 3) return '1-3 năm';
  if (years <= 5) return '3-5 năm';
  return '>5 năm';
}
