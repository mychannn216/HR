import React, { useState, useEffect } from 'react';
import { Select, Tag, Button, message, Image } from 'antd';
import {
  UserOutlined,
  FileWordOutlined,
  EditOutlined,
  FileTextOutlined,
  CalendarOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Employee, WorkStatus } from './types';
import { useSignedUrl } from '../../hooks/useSignedUrl';
import { exportContractToDocx } from '../../utils/contractExport';

interface EmployeeProfileViewProps {
  employees: Employee[];
  selectedEmployeeId?: string;
  onSelectEmployee?: (emp: Employee) => void;
  onEdit?: (emp: Employee) => void;
}

const workStatusBadge: Record<
  WorkStatus,
  { label: string; textClass: string; dotClass: string }
> = {
  active: {
    label: 'Đang làm',
    textClass: 'text-emerald-700 bg-emerald-50 border-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  inactive: {
    label: 'Đã nghỉ việc',
    textClass: 'text-red-700 bg-red-50 border-red-300',
    dotClass: 'bg-red-500',
  },
  maternity: {
    label: 'Nghỉ thai sản',
    textClass: 'text-amber-700 bg-amber-50 border-amber-300',
    dotClass: 'bg-amber-500',
  },
  probation: {
    label: 'Thử việc',
    textClass: 'text-blue-700 bg-blue-50 border-blue-300',
    dotClass: 'bg-blue-500',
  },
};

export const EmployeeProfileView: React.FC<EmployeeProfileViewProps> = ({
  employees,
  selectedEmployeeId,
  onSelectEmployee,
  onEdit,
}) => {
  // Chọn nhân sự mặc định: ưu tiên selectedEmployeeId hoặc nhân sự đầu tiên
  const [currentId, setCurrentId] = useState<string>(
    selectedEmployeeId || employees[0]?.id || ''
  );
  const [avatarError, setAvatarError] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  useEffect(() => {
    if (selectedEmployeeId) {
      setCurrentId(selectedEmployeeId);
      setAvatarError(false);
    } else if (!currentId && employees.length > 0) {
      setCurrentId(employees[0].id);
    }
  }, [selectedEmployeeId, employees, currentId]);

  const currentEmp =
    employees.find((e) => e.id === currentId) || employees[0];

  const avatarSrc = useSignedUrl(
    currentEmp?.avatar_url || currentEmp?.id_card_front_url
  );
  const cccdFront = useSignedUrl(currentEmp?.id_card_front_url);
  const cccdBack = useSignedUrl(currentEmp?.id_card_back_url);

  if (!currentEmp) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
        Chưa có dữ liệu nhân sự để hiển thị profile.
      </div>
    );
  }

  const workStatus: WorkStatus =
    currentEmp.work_status ||
    (currentEmp.status === 'inactive'
      ? 'inactive'
      : currentEmp.status === 'probation'
      ? 'probation'
      : 'active');

  const statusInfo = workStatusBadge[workStatus] || workStatusBadge.active;

  // Lấy 2 chữ cái đầu để làm avatar fallback
  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleExportContract = async () => {
    try {
      setIsExportingDocx(true);
      message.loading({
        content: `Đang tạo hợp đồng cho ${currentEmp.full_name}...`,
        key: 'profileDocx',
      });

      const docxData: any = {
        ...currentEmp,
        id_card_no: currentEmp.id_card_number || currentEmp.id_card_no || '',
        id_card_issue_date:
          currentEmp.id_card_date || currentEmp.id_card_issue_date || null,
        id_card_issue_place:
          currentEmp.id_card_place || currentEmp.id_card_issue_place || '',
        bank_account_no:
          currentEmp.bank_account_number || currentEmp.bank_account_no || '',
        contract_start_date:
          currentEmp.join_date || currentEmp.start_date || currentEmp.contract_start_date || null,
        contract_end_date:
          currentEmp.leave_date || currentEmp.end_date || currentEmp.contract_end_date || null,
      };

      await exportContractToDocx(docxData);
      message.success({
        content: `Xuất hợp đồng cho ${currentEmp.full_name} thành công!`,
        key: 'profileDocx',
      });
    } catch (err: any) {
      console.error(err);
      message.error({
        content: `Lỗi xuất hợp đồng: ${err.message || 'Lỗi server'}`,
        key: 'profileDocx',
      });
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* THANH CHỌN NHANH NHÂN SỰ THEO MẪU VIDEO (GIÂY 0:24-0:29) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
            Chọn xem Profile nhân sự:
          </div>
          <Select
            value={currentEmp.id}
            onChange={(val) => {
              setCurrentId(val);
              setAvatarError(false);
              const found = employees.find((e) => e.id === val);
              if (found && onSelectEmployee) onSelectEmployee(found);
            }}
            className="w-72"
            options={employees.map((e) => ({
              label: `${e.code || 'NV'} | ${e.full_name} (${e.position})`,
              value: e.id,
            }))}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            icon={<FileWordOutlined className="text-blue-600" />}
            loading={isExportingDocx}
            onClick={handleExportContract}
            className="border-slate-300 text-slate-700 hover:text-blue-600"
          >
            Xuất hợp đồng (.docx)
          </Button>

          {onEdit && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => onEdit(currentEmp)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Chỉnh sửa
            </Button>
          )}
        </div>
      </div>

      {/* KHU VỰC PROFILE NHÂN SỰ CHUẨN GIAO DIỆN VIDEO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CỘT TRÁI (4 COLS): THÔNG TIN NHÂN SỰ */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col items-center text-center">
          <div className="w-full text-left font-bold text-xs uppercase text-slate-500 tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
            <UserOutlined className="text-blue-600" /> Thông tin nhân sự
          </div>

          {/* ẢNH THẺ CHÂN DUNG 3:4 */}
          <div className="relative aspect-[3/4] w-52 rounded-2xl overflow-hidden shadow-md border-2 border-white bg-slate-100 my-4 flex items-center justify-center">
            {!avatarError && avatarSrc ? (
              <img
                src={avatarSrc}
                alt={currentEmp.full_name}
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-100">
                <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-blue-600 text-2xl font-bold border border-slate-200">
                  {getInitials(currentEmp.full_name)}
                </div>
                <span className="text-xs text-slate-500 mt-2 font-medium">Chưa có ảnh</span>
              </div>
            )}
          </div>

          {/* MÃ SỐ & HỌ TÊN */}
          <div className="text-base font-extrabold text-blue-900 uppercase">
            <span className="text-blue-600 mr-1.5">{currentEmp.code || 'MS000'} |</span>
            {currentEmp.full_name}
          </div>

          {/* GIỚI TÍNH */}
          {currentEmp.gender && (
            <div className="text-xs text-slate-500 mt-1 font-medium">
              Giới tính: <span className="text-slate-800 font-semibold">{currentEmp.gender}</span>
            </div>
          )}

          {/* CHỨC VỤ - PHÒNG BAN */}
          <div className="text-xs text-slate-700 font-semibold mt-1">
            {currentEmp.position || 'Chưa phân công'}
            {currentEmp.department ? ` - ${currentEmp.department}` : ''}
          </div>

          {/* TAG TRẠNG THÁI KÉP THEO VIDEO */}
          <div className="mt-3 flex items-center justify-center gap-2">
            <Tag color="blue" className="px-2.5 py-0.5 text-xs m-0 font-medium">
              {currentEmp.contract_type || 'Chính thức'}
            </Tag>
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-semibold border ${statusInfo.textClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
              {statusInfo.label}
            </span>
          </div>
        </div>

        {/* CỘT PHẢI (8 COLS): TỔNG QUAN & HỢP ĐỒNG */}
        <div className="lg:col-span-8 space-y-5">
          {/* KHỐI TRÊN: THÔNG TIN TỔNG QUAN */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
            <div className="font-bold text-xs uppercase text-slate-500 tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <CalendarOutlined className="text-blue-600" /> Thông tin tổng quan
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3.5 gap-x-6 mt-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Ngày sinh:</span>
                <span className="font-semibold text-slate-800">
                  {currentEmp.dob ? dayjs(currentEmp.dob).format('DD/MM/YYYY') : 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Số điện thoại:</span>
                <span className="font-semibold text-slate-800 font-mono">
                  {currentEmp.phone || 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Ngày gia nhập (vào làm):</span>
                <span className="font-semibold text-emerald-700">
                  {currentEmp.join_date ? dayjs(currentEmp.join_date).format('DD/MM/YYYY') : 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Ngày nghỉ việc:</span>
                <span className="font-semibold text-red-600">
                  {currentEmp.leave_date ? dayjs(currentEmp.leave_date).format('DD/MM/YYYY') : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Tốt nghiệp / Học vấn:</span>
                <span className="font-semibold text-slate-800">
                  {currentEmp.education || 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span className="text-slate-500">Nơi ở hiện nay:</span>
                <span className="font-semibold text-slate-800 truncate max-w-[200px]" title={currentEmp.permanent_address}>
                  {currentEmp.permanent_address || 'Chưa cập nhật'}
                </span>
              </div>

              <div className="sm:col-span-2 flex items-start justify-between pt-1">
                <span className="text-slate-500 flex-shrink-0 mr-4">Ghi chú:</span>
                <span className="font-medium text-slate-700 text-right">
                  {currentEmp.notes || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* KHỐI DƯỚI: THÔNG TIN HỢP ĐỒNG (THEO VIDEO GIÂY 0:28) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
            <div className="font-bold text-xs uppercase text-slate-500 tracking-wider pb-3 border-b border-slate-100 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileTextOutlined className="text-blue-600" /> Thông tin hợp đồng
              </span>
              <span className="text-[11px] text-blue-600 font-normal">Quản lý thời hạn & văn bản</span>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              {/* 1. NGÀY BẮT ĐẦU HỢP ĐỒNG */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 gap-2">
                <div>
                  <span className="font-bold text-slate-800">Ngày bắt đầu HĐ:</span>
                  <span className="ml-2 text-slate-600 font-mono">
                    {currentEmp.probation_contract_date ||
                      (currentEmp.contract_start_date
                        ? dayjs(currentEmp.contract_start_date).format('DD/MM/YYYY')
                        : 'Chưa cập nhật')}
                  </span>
                </div>
                <Button
                  size="small"
                  type="link"
                  icon={<FileWordOutlined />}
                  onClick={handleExportContract}
                  className="p-0 text-blue-600 hover:text-blue-700 h-auto self-start sm:self-auto"
                >
                  Xuất hợp đồng (.docx)
                </Button>
              </div>

              {/* 2. NGÀY KẾT THÚC HỢP ĐỒNG */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 gap-2">
                <div>
                  <span className="font-bold text-slate-800">Ngày kết thúc HĐ:</span>
                  <span className="ml-2 text-slate-600 font-mono">
                    {currentEmp.official_contract_date ||
                      (currentEmp.contract_end_date
                        ? dayjs(currentEmp.contract_end_date).format('DD/MM/YYYY')
                        : 'Không thời hạn')}
                  </span>
                </div>
                <Button
                  size="small"
                  type="link"
                  icon={<FileWordOutlined />}
                  onClick={handleExportContract}
                  className="p-0 text-blue-600 hover:text-blue-700 h-auto self-start sm:self-auto"
                >
                  Xuất hợp đồng (.docx)
                </Button>
              </div>

              {/* 3. BẢN SCAN CCCD PHÁP LÝ */}
              {(cccdFront || cccdBack) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 gap-2">
                  <div className="flex items-center gap-2">
                    <SafetyCertificateOutlined className="text-emerald-600" />
                    <span className="font-bold text-slate-800">Ảnh CCCD pháp lý:</span>
                    <span className="text-slate-500 font-mono">{currentEmp.id_card_number}</span>
                  </div>
                  <Image.PreviewGroup>
                    <div className="flex items-center gap-2">
                      {cccdFront && (
                        <Image
                          src={cccdFront}
                          alt="Mặt trước"
                          width={45}
                          height={28}
                          className="rounded object-cover border border-slate-300"
                        />
                      )}
                      {cccdBack && (
                        <Image
                          src={cccdBack}
                          alt="Mặt sau"
                          width={45}
                          height={28}
                          className="rounded object-cover border border-slate-300"
                        />
                      )}
                    </div>
                  </Image.PreviewGroup>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
