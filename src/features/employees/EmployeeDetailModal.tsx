import React, { useState, useEffect } from 'react';
import {
  Modal,
  Tabs,
  Tag,
  Descriptions,
  Image,
  Button,
  message,
  Tooltip,
  Form,
  Input,
  Select,
  DatePicker,
} from 'antd';
import {
  CopyOutlined,
  CheckOutlined,
  IdcardOutlined,
  BankOutlined,
  CalendarOutlined,
  PhoneOutlined,
  MailOutlined,
  HomeOutlined,
  QrcodeOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  EyeOutlined,
  FileWordOutlined,
  EditOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { Employee, EmployeeStatus } from './types';
import { UserRole } from '../../types';
import { useSignedUrl } from '../../hooks/useSignedUrl';
import { exportContractToDocx } from '../../utils/contractExport';
import { updateEmployee } from '../../services/employeeService';

interface EmployeeDetailModalProps {
  employee?: Employee | null;
  employeeId?: string | null;
  open: boolean;
  onClose: () => void;
  currentUserRole?: UserRole | 'admin' | string;
  onEmployeeUpdated?: (updated: Employee) => void;
}

const statusBadge: Record<
  EmployeeStatus,
  { label: string; color: string; bg: string; dot: string }
> = {
  active: {
    label: 'Đang làm việc',
    color: 'success',
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-300',
    dot: 'bg-emerald-500',
  },
  probation: {
    label: 'Thử việc',
    color: 'warning',
    bg: 'bg-amber-50 text-amber-700 border-amber-300',
    dot: 'bg-amber-500',
  },
  inactive: {
    label: 'Đã nghỉ việc',
    color: 'default',
    bg: 'bg-slate-100 text-slate-600 border-slate-300',
    dot: 'bg-slate-400',
  },
};

export const EmployeeDetailModal: React.FC<EmployeeDetailModalProps> = ({
  employee,
  open,
  onClose,
  currentUserRole = 'accountant',
  onEmployeeUpdated,
}) => {
  const queryClient = useQueryClient();
  const [currentEmp, setCurrentEmp] = useState<Employee | null>(employee || null);

  // States hỗ trợ tương tác & copy
  const [copiedBank, setCopiedBank] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedEmpId, setCopiedEmpId] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // State xuất hợp đồng .docx
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  // State form chỉnh sửa nhanh
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm] = Form.useForm();

  // Phân quyền: Chỉ leader hoặc accountant (hoặc admin) mới có quyền chỉnh sửa
  const canEdit =
    !currentUserRole ||
    currentUserRole === 'leader' ||
    currentUserRole === 'accountant' ||
    currentUserRole === 'admin';

  // Đồng bộ employee khi prop thay đổi
  useEffect(() => {
    setCurrentEmp(employee || null);
    if (open) {
      setAvatarError(false);
      setCopiedBank(false);
      setCopiedId(false);
      setCopiedEmpId(false);
    }
  }, [open, employee]);

  // Cập nhật lại initial values cho form chỉnh sửa khi currentEmp thay đổi
  useEffect(() => {
    if (currentEmp && isEditModalOpen) {
      editForm.setFieldsValue({
        full_name: currentEmp.full_name,
        position: currentEmp.position,
        status: currentEmp.status,
        contract_start_date: currentEmp.start_date || currentEmp.contract_start_date
          ? dayjs(currentEmp.start_date || currentEmp.contract_start_date)
          : null,
        contract_end_date: currentEmp.end_date || currentEmp.contract_end_date
          ? dayjs(currentEmp.end_date || currentEmp.contract_end_date)
          : null,
      });
    }
  }, [currentEmp, isEditModalOpen, editForm]);

  // Phân giải Signed URL cho các ảnh trong bucket Private (đặt trước early return đúng Rules of Hooks)
  const avatarUrl = useSignedUrl(
    currentEmp?.avatar_url || currentEmp?.id_card_front_url
  );
  const cccdFrontUrl = useSignedUrl(
    currentEmp?.id_card_front_url || (currentEmp as any)?.id_card_front
  );
  const cccdBackUrl = useSignedUrl(
    currentEmp?.id_card_back_url || (currentEmp as any)?.id_card_back
  );
  const qrCodeUrl = useSignedUrl(currentEmp?.qr_code_url);

  if (!currentEmp) return null;

  const status = statusBadge[currentEmp.status] || statusBadge.active;

  // Sinh mã VietQR tự động nếu có ngân hàng và số tài khoản
  const fallbackVietQrUrl =
    !qrCodeUrl && currentEmp.bank_name && currentEmp.bank_account_number
      ? `https://api.vietqr.io/image/vietinbank-${currentEmp.bank_account_number}-compact.jpg?accountName=${encodeURIComponent(
          currentEmp.full_name
        )}`
      : null;

  const displayQrUrl = qrCodeUrl || fallbackVietQrUrl;

  // Lấy chữ cái đầu làm avatar fallback
  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleCopy = (text: string, type: 'bank' | 'id' | 'empid') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    if (type === 'bank') {
      setCopiedBank(true);
      setTimeout(() => setCopiedBank(false), 2000);
      message.success('Đã sao chép số tài khoản');
    } else if (type === 'id') {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
      message.success('Đã sao chép số CCCD');
    } else {
      setCopiedEmpId(true);
      setTimeout(() => setCopiedEmpId(false), 2000);
      message.success('Đã sao chép mã định danh nhân sự');
    }
  };

  // 1. XỬ LÝ XUẤT HỢP ĐỒNG .DOCX
  const handleExportContractDocx = async () => {
    if (!currentEmp) return;
    try {
      setIsExportingDocx(true);
      message.loading({
        content: `Đang tạo hợp đồng .docx cho ${currentEmp.full_name}...`,
        key: 'exportDocx',
      });

      // Map chuẩn dữ liệu tương thích với hàm exportContractToDocx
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
          currentEmp.start_date || currentEmp.contract_start_date || null,
        contract_end_date:
          currentEmp.end_date || currentEmp.contract_end_date || null,
      };

      await exportContractToDocx(docxData);
      message.success({
        content: `Xuất file hợp đồng khung cho ${currentEmp.full_name} thành công!`,
        key: 'exportDocx',
      });
    } catch (err: any) {
      console.error('Lỗi khi xuất hợp đồng .docx:', err);
      message.error({
        content: `Xuất hợp đồng thất bại: ${err?.message || 'Có lỗi xảy ra'}`,
        key: 'exportDocx',
      });
    } finally {
      setIsExportingDocx(false);
    }
  };

  // 2. XỬ LÝ LƯU CHỈNH SỬA NHANH HỒ SƠ LÊN SUPABASE
  const handleSaveEdit = async (values: any) => {
    if (!currentEmp?.id) return;
    try {
      setIsSaving(true);
      const payload = {
        full_name: values.full_name?.trim(),
        position: values.position?.trim(),
        status: values.status,
        contract_start_date: values.contract_start_date
          ? values.contract_start_date.format('YYYY-MM-DD')
          : null,
        contract_end_date: values.contract_end_date
          ? values.contract_end_date.format('YYYY-MM-DD')
          : null,
      };

      const updated = await updateEmployee(currentEmp.id, payload as any);

      // Cập nhật lại state cục bộ hiển thị
      const newEmpState: Employee = {
        ...currentEmp,
        full_name: updated.full_name || currentEmp.full_name,
        position: updated.position || currentEmp.position,
        status: (updated.status as any) || currentEmp.status,
        start_date: updated.contract_start_date || undefined,
        end_date: updated.contract_end_date || undefined,
        contract_start_date: updated.contract_start_date,
        contract_end_date: updated.contract_end_date,
      };

      setCurrentEmp(newEmpState);
      if (onEmployeeUpdated) {
        onEmployeeUpdated(newEmpState);
      }

      // Làm mới cache TanStack React Query để UI đồng bộ dữ liệu mới nhất
      await queryClient.invalidateQueries({ queryKey: ['employees'] });

      message.success('Cập nhật hồ sơ nhân sự thành công!');
      setIsEditModalOpen(false);
    } catch (err: any) {
      console.error('Lỗi cập nhật nhân sự:', err);
      message.error(`Cập nhật thất bại: ${err.message || 'Lỗi server'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const idCardDisplay =
    currentEmp.id_card_number || currentEmp.id_card_no || 'Chưa cập nhật';
  const bankAccountDisplay =
    currentEmp.bank_account_number || currentEmp.bank_account_no || 'Chưa cập nhật';
  const startDateDisplay =
    currentEmp.start_date || currentEmp.contract_start_date || 'Chưa cập nhật';
  const endDateDisplay =
    currentEmp.end_date || currentEmp.contract_end_date || 'Không thời hạn';

  const tabItems = [
    {
      key: 'work',
      label: (
        <span className="flex items-center gap-1.5 font-semibold text-sm">
          <CalendarOutlined /> Hợp đồng & Công việc
        </span>
      ),
      children: (
        <div className="space-y-4 pt-2">
          <Descriptions
            bordered
            size="small"
            column={{ xs: 1, sm: 2 }}
            className="bg-white rounded-xl overflow-hidden border border-slate-200/80"
          >
            <Descriptions.Item label="Chức danh / Vị trí">
              <span className="font-bold text-slate-800">
                {currentEmp.position || 'Chưa phân công'}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Phòng ban / Khối">
              <span className="text-slate-700">
                {currentEmp.department || 'Chưa cập nhật'}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Loại hợp đồng">
              <Tag color="blue">{currentEmp.contract_type || 'Hợp đồng lao động'}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Trạng thái làm việc">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${status.bg}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                {status.label}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Ngày bắt đầu">
              <span className="font-medium text-slate-700">
                {startDateDisplay}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Ngày kết thúc / Hạn HĐ">
              <span className="font-medium text-slate-700">
                {endDateDisplay}
              </span>
            </Descriptions.Item>

            {/* Thông tin người tạo hồ sơ từ Supabase public.profiles */}
            <Descriptions.Item label="Người tạo hồ sơ" span={2}>
              {currentEmp.created_by_profile ? (
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                    {(currentEmp.created_by_profile.full_name || 'U').charAt(0)}
                  </div>
                  <span className="font-semibold text-slate-800">
                    {currentEmp.created_by_profile.full_name ||
                      currentEmp.created_by_profile.email}
                  </span>
                  {currentEmp.created_by_profile.role && (
                    <Tag color="cyan" className="m-0 text-xs font-medium">
                      {currentEmp.created_by_profile.role === 'accountant'
                        ? 'Kế toán viên'
                        : 'Trưởng dự án (Leader)'}
                    </Tag>
                  )}
                  {currentEmp.created_by_profile.email && (
                    <span className="text-xs text-slate-400">
                      ({currentEmp.created_by_profile.email})
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs text-slate-400">
                  {currentEmp.created_by
                    ? `ID: ${currentEmp.created_by}`
                    : 'Hệ thống'}
                </span>
              )}
            </Descriptions.Item>
          </Descriptions>

          {currentEmp.notes && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                Ghi chú & Đánh giá công việc:
              </div>
              <p className="text-sm text-slate-700 m-0 leading-relaxed">
                {currentEmp.notes}
              </p>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'legal',
      label: (
        <span className="flex items-center gap-1.5 font-semibold text-sm">
          <IdcardOutlined /> Hồ sơ pháp lý
        </span>
      ),
      children: (
        <div className="space-y-4 pt-2">
          <Descriptions
            bordered
            size="small"
            column={{ xs: 1, sm: 2 }}
            className="bg-white rounded-xl overflow-hidden border border-slate-200/80"
          >
            <Descriptions.Item label="Số CCCD / CMND" span={2}>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-base text-slate-900 tracking-wider">
                  {idCardDisplay}
                </span>
                <Tooltip title={copiedId ? 'Đã sao chép' : 'Sao chép số CCCD'}>
                  <Button
                    size="small"
                    type="text"
                    icon={
                      copiedId ? (
                        <CheckOutlined className="text-emerald-500" />
                      ) : (
                        <CopyOutlined />
                      )
                    }
                    onClick={() => handleCopy(idCardDisplay, 'id')}
                  >
                    {copiedId ? 'Đã copy' : 'Sao chép'}
                  </Button>
                </Tooltip>
              </div>
            </Descriptions.Item>
            <Descriptions.Item label="Ngày cấp">
              {currentEmp.id_card_date ||
                currentEmp.id_card_issue_date ||
                'Chưa cập nhật'}
            </Descriptions.Item>
            <Descriptions.Item label="Nơi cấp">
              {currentEmp.id_card_place ||
                currentEmp.id_card_issue_place ||
                'Cục Cảnh sát QLHC về TTXH'}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày sinh">
              {currentEmp.dob || 'Chưa cập nhật'}
            </Descriptions.Item>
            <Descriptions.Item label="Giới tính">
              {currentEmp.gender || 'Chưa rõ'}
            </Descriptions.Item>
            <Descriptions.Item label="Nơi thường trú" span={2}>
              <div className="flex items-start gap-1.5 text-slate-700">
                <HomeOutlined className="text-slate-400 mt-1 flex-shrink-0" />
                <span>
                  {currentEmp.permanent_address || 'Chưa có thông tin thường trú'}
                </span>
              </div>
            </Descriptions.Item>
          </Descriptions>

          {/* XEM TRƯỚC ẢNH CCCD 2 MẶT SỬ DỤNG IMAGE.PREVIEWGROUP */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <SafetyCertificateOutlined className="text-blue-600" />
                Ảnh chụp CCCD 2 mặt (Bấm để phóng to và duyệt ảnh)
              </div>
              <span className="text-[11px] text-slate-400">
                Hỗ trợ xoay / phóng to 360°
              </span>
            </div>

            <Image.PreviewGroup>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* MẶT TRƯỚC */}
                <div className="border border-slate-200 rounded-xl p-3 bg-white text-center shadow-sm">
                  <div className="text-xs font-semibold text-slate-600 mb-2 flex items-center justify-between">
                    <span>Mặt trước CCCD</span>
                    {cccdFrontUrl && (
                      <span className="text-[11px] text-blue-600 font-normal flex items-center gap-1">
                        <EyeOutlined /> Nhấn để phóng to
                      </span>
                    )}
                  </div>
                  {cccdFrontUrl ? (
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-slate-100 flex items-center justify-center">
                      <Image
                        src={cccdFrontUrl}
                        alt="CCCD mặt trước"
                        className="object-cover w-full h-full rounded-lg"
                        fallback="https://placehold.co/400x250/e2e8f0/64748b?text=Anh+CCCD+Mat+Truoc"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/10] rounded-lg bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 text-xs">
                      <IdcardOutlined className="text-2xl mb-1 text-slate-300" />
                      <span>Chưa tải ảnh mặt trước</span>
                    </div>
                  )}
                </div>

                {/* MẶT SAU */}
                <div className="border border-slate-200 rounded-xl p-3 bg-white text-center shadow-sm">
                  <div className="text-xs font-semibold text-slate-600 mb-2 flex items-center justify-between">
                    <span>Mặt sau CCCD</span>
                    {cccdBackUrl && (
                      <span className="text-[11px] text-blue-600 font-normal flex items-center gap-1">
                        <EyeOutlined /> Nhấn để phóng to
                      </span>
                    )}
                  </div>
                  {cccdBackUrl ? (
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-slate-100 flex items-center justify-center">
                      <Image
                        src={cccdBackUrl}
                        alt="CCCD mặt sau"
                        className="object-cover w-full h-full rounded-lg"
                        fallback="https://placehold.co/400x250/e2e8f0/64748b?text=Anh+CCCD+Mat+Sau"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/10] rounded-lg bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 text-xs">
                      <IdcardOutlined className="text-2xl mb-1 text-slate-300" />
                      <span>Chưa tải ảnh mặt sau</span>
                    </div>
                  )}
                </div>
              </div>
            </Image.PreviewGroup>
          </div>
        </div>
      ),
    },
    {
      key: 'bank',
      label: (
        <span className="flex items-center gap-1.5 font-semibold text-sm">
          <BankOutlined /> Thanh toán
        </span>
      ),
      children: (
        <div className="space-y-4 pt-2">
          <div className="bg-gradient-to-br from-blue-50 via-indigo-50/40 to-slate-50 border border-blue-200/80 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-sm">
            <div className="flex-1 w-full sm:w-auto">
              <div className="text-xs text-blue-600 font-bold uppercase tracking-wider">
                Ngân hàng thụ hưởng quyết toán
              </div>
              <div className="text-xl font-black text-slate-900 mt-1">
                {currentEmp.bank_name || 'Chưa cập nhật tên ngân hàng'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {currentEmp.bank_branch ||
                  'Chi nhánh / Phòng giao dịch mặc định'}
              </div>

              {/* SỐ TÀI KHOẢN NGÂN HÀNG */}
              <div className="mt-4 flex items-center gap-3 bg-white/80 backdrop-blur-sm border border-blue-200/60 px-3.5 py-2 rounded-xl w-fit">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold leading-none">
                    Số tài khoản (STK)
                  </div>
                  <span className="font-mono text-xl font-black text-blue-700 tracking-wider">
                    {bankAccountDisplay}
                  </span>
                </div>
                <Tooltip title={copiedBank ? 'Đã sao chép' : 'Sao chép STK'}>
                  <Button
                    size="small"
                    shape="circle"
                    type="primary"
                    className="bg-blue-600 shadow-none ml-1"
                    icon={copiedBank ? <CheckOutlined /> : <CopyOutlined />}
                    onClick={() => handleCopy(bankAccountDisplay, 'bank')}
                  />
                </Tooltip>
              </div>

              <div className="text-xs text-slate-600 mt-3 uppercase font-bold">
                Chủ TK:{' '}
                <span className="text-slate-900">{currentEmp.full_name}</span>
              </div>
            </div>

            {/* MÃ QR THANH TOÁN VIETQR */}
            <div className="flex flex-col items-center flex-shrink-0 bg-white p-3 rounded-2xl shadow-sm border border-slate-200">
              {displayQrUrl ? (
                <div className="w-32 h-32 flex items-center justify-center overflow-hidden rounded-xl bg-slate-50">
                  <Image
                    src={displayQrUrl}
                    alt="VietQR thanh toán"
                    width={128}
                    height={128}
                    className="rounded-xl object-contain"
                  />
                </div>
              ) : (
                <div className="w-32 h-32 bg-slate-100 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs">
                  <QrcodeOutlined className="text-3xl mb-1.5 text-slate-300" />
                  <span>Không có mã QR</span>
                </div>
              )}
              <span className="text-[11px] text-slate-500 mt-2 font-semibold">
                Quét mã VietQR chuyển khoản
              </span>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <Modal
        open={open}
        onCancel={onClose}
        footer={null}
        width={920}
        centered
        destroyOnClose
        styles={{
          content: {
            borderRadius: 24,
            padding: '24px',
            overflow: 'hidden',
          },
        }}
      >
        <div className="flex flex-col md:flex-row gap-6">
          {/* CỘT TRÁI: ẢNH CHÂN DUNG LỚN 3:4 & THÔNG TIN CƠ BẢN */}
          <div className="w-full md:w-64 flex-shrink-0 flex flex-col items-center text-center pb-4 md:pb-0 md:border-r md:border-slate-100 md:pr-5">
            {/* KHUNG ẢNH THẺ 3:4 CÓ FALLBACK KHI LỖI HOẶC CHƯA CÓ */}
            <div className="relative aspect-[3/4] w-48 rounded-2xl overflow-hidden shadow-md border-2 border-white bg-slate-100 mb-4 flex items-center justify-center">
              {!avatarError && avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={currentEmp.full_name}
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-gradient-to-b from-slate-100 to-slate-200 select-none">
                  <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-blue-600 text-2xl font-bold border border-slate-200">
                    {getInitials(currentEmp.full_name)}
                  </div>
                  <span className="text-xs text-slate-500 mt-2 font-medium flex items-center gap-1">
                    <UserOutlined /> Chưa có ảnh thẻ
                  </span>
                </div>
              )}

              {/* TAG TRẠNG THÁI NẰM TRÊN GÓC ẢNH */}
              <div className="absolute top-2.5 right-2.5">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-sm backdrop-blur-md ${status.bg}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </span>
              </div>
            </div>

            {/* TÊN NHÂN SỰ IN ĐẬM VIẾT HOA */}
            <h2
              className="text-lg font-black text-slate-900 uppercase tracking-tight m-0"
              title={currentEmp.full_name}
            >
              {currentEmp.full_name}
            </h2>

            {/* CHỨC DANH / VỊ TRÍ */}
            <div className="mt-1.5">
              <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200/60 inline-block max-w-full truncate">
                {currentEmp.position}
              </span>
            </div>

            {/* MÃ ĐỊNH DANH NHÂN SỰ VÀ LIÊN HỆ */}
            <div className="w-full mt-4 space-y-2 text-left border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex items-center justify-between font-mono text-[11px] bg-slate-50 px-2 py-1 rounded border border-slate-200/60">
                <span className="text-slate-400">Mã NV:</span>
                <div className="flex items-center gap-1">
                  <span
                    className="font-semibold text-slate-700 truncate max-w-[130px]"
                    title={currentEmp.id}
                  >
                    {currentEmp.id}
                  </span>
                  <Tooltip title={copiedEmpId ? 'Đã sao chép' : 'Sao chép mã NV'}>
                    <Button
                      size="small"
                      type="text"
                      icon={
                        copiedEmpId ? (
                          <CheckOutlined className="text-emerald-500" />
                        ) : (
                          <CopyOutlined />
                        )
                      }
                      onClick={() => handleCopy(currentEmp.id, 'empid')}
                      className="p-0.5 h-auto text-slate-400 hover:text-blue-600"
                    />
                  </Tooltip>
                </div>
              </div>

              {currentEmp.phone && (
                <div className="flex items-center gap-2">
                  <PhoneOutlined className="text-slate-400" />
                  <span className="font-medium">{currentEmp.phone}</span>
                </div>
              )}

              {currentEmp.email && (
                <div className="flex items-center gap-2 truncate">
                  <MailOutlined className="text-slate-400 flex-shrink-0" />
                  <span className="truncate">{currentEmp.email}</span>
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: HEADER VỚI ACTION BUTTONS & TABS ANTD */}
          <div className="flex-1 overflow-hidden flex flex-col justify-between">
            <div>
              {/* THANH TIÊU ĐỀ KÈM 2 NÚT HÀNH ĐỘNG CHÍNH */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-800 m-0">
                    Hồ sơ chi tiết nhân sự
                  </h3>
                  <p className="text-xs text-slate-400 m-0">
                    Hợp đồng, ảnh scan CCCD và tài khoản quyết toán
                  </p>
                </div>

                {/* KHỐI ACTION BUTTONS */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* 1. NÚT XUẤT HỢP ĐỒNG (.DOCX) */}
                  <Button
                    icon={<FileWordOutlined className="text-blue-600" />}
                    loading={isExportingDocx}
                    onClick={handleExportContractDocx}
                    className="font-medium text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm"
                  >
                    Xuất hợp đồng (.docx)
                  </Button>

                  {/* 2. NÚT CHỈNH SỬA HỒ SƠ (PHÂN QUYỀN LEADER / ACCOUNTANT) */}
                  <Tooltip
                    title={
                      !canEdit
                        ? 'Chỉ người dùng có quyền Kế toán (accountant) hoặc Trưởng dự án (leader) mới được chỉnh sửa'
                        : ''
                    }
                  >
                    <Button
                      type="primary"
                      icon={<EditOutlined />}
                      disabled={!canEdit}
                      onClick={() => setIsEditModalOpen(true)}
                      className="bg-blue-600 hover:bg-blue-700 font-medium shadow-sm shadow-blue-500/20"
                    >
                      Chỉnh sửa hồ sơ
                    </Button>
                  </Tooltip>
                </div>
              </div>

              {/* TABS NỘI DUNG */}
              <Tabs
                defaultActiveKey="work"
                items={tabItems}
                className="employee-tabs"
              />
            </div>

            {/* FOOTER ĐÓNG MODAL */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                {currentEmp.updated_at
                  ? `Cập nhật lần cuối: ${dayjs(currentEmp.updated_at).format(
                      'DD/MM/YYYY HH:mm'
                    )}`
                  : ''}
              </span>
              <Button onClick={onClose} className="rounded-lg">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* MODAL FORM CHỈNH SỬA NHANH HỒ SƠ NHÂN SỰ */}
      <Modal
        open={isEditModalOpen}
        title={
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
            <EditOutlined className="text-blue-600" />
            <span>Chỉnh sửa hồ sơ: {currentEmp.full_name}</span>
          </div>
        }
        onCancel={() => setIsEditModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={560}
        styles={{
          content: {
            borderRadius: 20,
            padding: '24px',
          },
        }}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleSaveEdit}
          className="mt-3"
        >
          <Form.Item
            name="full_name"
            label="Họ và tên nhân sự"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Ví dụ: Nguyễn Văn An" className="rounded-lg py-1.5" />
          </Form.Item>

          <Form.Item
            name="position"
            label="Chức danh / Vị trí công tác"
            rules={[{ required: true, message: 'Vui lòng nhập chức danh' }]}
          >
            <Input
              placeholder="Ví dụ: Tech Lead, Frontend Dev, Kế toán"
              className="rounded-lg py-1.5"
            />
          </Form.Item>

          <Form.Item
            name="status"
            label="Trạng thái làm việc"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái' }]}
          >
            <Select
              className="rounded-lg"
              options={[
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Đang làm việc (Active)
                    </span>
                  ),
                  value: 'active',
                },
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-amber-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Thử việc (Probation)
                    </span>
                  ),
                  value: 'probation',
                },
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      Đã nghỉ việc (Inactive)
                    </span>
                  ),
                  value: 'inactive',
                },
              ]}
            />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item
              name="contract_start_date"
              label="Ngày bắt đầu hợp đồng"
            >
              <DatePicker
                format="YYYY-MM-DD"
                placeholder="Chọn ngày bắt đầu"
                className="w-full rounded-lg py-1.5"
              />
            </Form.Item>

            <Form.Item
              name="contract_end_date"
              label="Ngày kết thúc hợp đồng"
              extra="Để trống nếu là hợp đồng vô thời hạn"
            >
              <DatePicker
                format="YYYY-MM-DD"
                placeholder="Chọn ngày kết thúc"
                className="w-full rounded-lg py-1.5"
                allowClear
              />
            </Form.Item>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 mt-4">
            <Button
              onClick={() => setIsEditModalOpen(false)}
              className="rounded-lg"
            >
              Hủy bỏ
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={isSaving}
              className="bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-500/20 font-semibold"
            >
              Lưu thay đổi
            </Button>
          </div>
        </Form>
      </Modal>
    </>
  );
};
