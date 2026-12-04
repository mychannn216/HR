import React, { useState } from 'react';
import {
  RightOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Employee, WorkStatus } from './types';
import { useSignedUrl } from '../../hooks/useSignedUrl';

interface EmployeeCardProps {
  employee: Employee;
  onViewDetail: (employee: Employee) => void;
}

// Cấu hình tag tình trạng làm việc theo chuẩn video
const workStatusConfig: Record<
  WorkStatus,
  { label: string; textClass: string; dotClass: string }
> = {
  active: {
    label: 'Đang làm',
    textClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  inactive: {
    label: 'Đã nghỉ việc',
    textClass: 'text-red-700 bg-red-50 border-red-200',
    dotClass: 'bg-red-500',
  },
  maternity: {
    label: 'Nghỉ thai sản',
    textClass: 'text-amber-700 bg-amber-50 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  probation: {
    label: 'Thử việc',
    textClass: 'text-blue-700 bg-blue-50 border-blue-200',
    dotClass: 'bg-blue-500',
  },
};

export const EmployeeCard: React.FC<EmployeeCardProps> = ({
  employee,
  onViewDetail,
}) => {
  const [imageError, setImageError] = useState(false);
  const avatarSrc = useSignedUrl(employee.avatar_url || employee.id_card_front_url);

  const workStatus: WorkStatus =
    employee.work_status ||
    (employee.status === 'inactive'
      ? 'inactive'
      : employee.status === 'probation'
      ? 'probation'
      : 'active');

  const statusInfo = workStatusConfig[workStatus] || workStatusConfig.active;

  // Lấy 2 chữ cái đầu để làm avatar fallback
  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const codeDisplay = employee.code ? `(${employee.code})` : '';
  const contractTypeDisplay = employee.contract_type || 'Chính thức';

  // Rút gọn tên phòng ban nếu dài (VD: Phòng Kinh doanh -> PKD)
  const getDeptShort = (dept?: string) => {
    if (!dept) return '';
    if (dept.includes('Ban lãnh đạo')) return 'BLĐ';
    if (dept.includes('Kinh doanh')) return 'PKD';
    if (dept.includes('Marketing')) return 'MKT';
    if (dept.includes('Kế toán')) return 'PKT';
    if (dept.includes('Nhân sự')) return 'PNS';
    return dept;
  };

  return (
    <div
      onClick={() => onViewDetail(employee)}
      className="group relative bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-blue-400 hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* KHUNG ẢNH THẺ TỈ LỆ 3:4 */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200 flex items-center justify-center">
        {!imageError && avatarSrc ? (
          <img
            src={avatarSrc}
            alt={employee.full_name}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-400 select-none">
            <div className="w-16 h-16 rounded-2xl bg-white/90 shadow-sm flex items-center justify-center text-blue-600 text-xl font-bold border border-slate-200">
              {getInitials(employee.full_name)}
            </div>
            <span className="text-[11px] mt-2 text-slate-500 font-medium flex items-center gap-1">
              <UserOutlined /> Ảnh thẻ
            </span>
          </div>
        )}

        {/* Lớp gradient nhẹ phủ ảnh */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {/* MÃ NHÂN SỰ NẰM GÓC TRÊN */}
        {employee.code && (
          <div className="absolute top-2.5 left-2.5 z-10">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono bg-black/60 text-white backdrop-blur-md shadow-sm">
              {employee.code}
            </span>
          </div>
        )}
      </div>

      {/* THÔNG TIN NHÂN SỰ PHÍA DƯỚI */}
      <div className="p-3.5 flex flex-col flex-1 justify-between bg-white text-center">
        <div>
          {/* Tên nhân viên in hoa đậm + Mã số NV theo mẫu video */}
          <h3
            className="font-bold text-slate-900 uppercase text-sm leading-tight tracking-tight truncate group-hover:text-blue-600 transition-colors m-0"
            title={`${employee.full_name} ${codeDisplay}`}
          >
            {employee.full_name} <span className="text-blue-600 font-bold">{codeDisplay}</span>
          </h3>

          {/* Vị trí chức danh - Phòng ban */}
          <div className="text-xs text-slate-500 font-medium mt-1 truncate" title={employee.position || 'Chưa phân công'}>
            {employee.position || <span className="italic text-slate-400">Chưa phân công</span>}
            {employee.department ? ` - ${getDeptShort(employee.department)}` : ''}
          </div>

          {/* HỆ THỐNG 2 TAG TRẠNG THÁI SONG SONG THEO VIDEO */}
          <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
            {/* Tag 1: Loại HĐ */}
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium border border-slate-200/80">
              {contractTypeDisplay}
            </span>

            {/* Tag 2: Tình trạng làm việc */}
            <span
              className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-semibold border ${statusInfo.textClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
              {statusInfo.label}
            </span>
          </div>
        </div>

        {/* NÚT CLICK ĐỂ XEM CHI TIẾT */}
        <div className="pt-2.5 mt-3 border-t border-slate-100 flex items-center justify-center text-xs text-blue-600 font-semibold group-hover:text-blue-700">
          <span>Click để xem chi tiết</span>
          <RightOutlined className="text-[10px] ml-1 group-hover:translate-x-1 transition-transform duration-200" />
        </div>
      </div>
    </div>
  );
};
