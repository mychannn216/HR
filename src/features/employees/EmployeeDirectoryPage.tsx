import React, { useState, useMemo } from 'react';
import { Button, Spin, Alert, Segmented } from 'antd';
import {
  UserAddOutlined,
  AppstoreOutlined,
  ReloadOutlined,
  IdcardOutlined,
  TableOutlined,
} from '@ant-design/icons';
import { Employee, EmployeeStatus, EmployeeStats } from './types';
import { useEmployees } from './useEmployees';
import { useRealtimeEmployees } from './useRealtimeEmployees';
import { EmployeeFilterBar } from './EmployeeFilterBar';
import { EmployeeGrid } from './EmployeeGrid';
import { EmployeeDetailModal } from './EmployeeDetailModal';
import { EmployeeProfileView } from './EmployeeProfileView';
import { EmployeeDataSheet } from './EmployeeDataSheet';

interface EmployeeDirectoryPageProps {
  onAddNew?: () => void;
  currentUserRole?: string;
}

type ViewMode = 'grid' | 'profile' | 'datasheet';

/**
 * Hàm hỗ trợ loại bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu
 */
function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export const EmployeeDirectoryPage: React.FC<EmployeeDirectoryPageProps> = ({
  onAddNew,
  currentUserRole,
}) => {
  // 1. Kích hoạt đồng bộ Realtime cho danh mục nhân sự từ Supabase
  useRealtimeEmployees();

  // 2. Lấy dữ liệu danh sách nhân sự từ Supabase API qua React Query
  const {
    data: employees = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useEmployees();

  // Quản lý chế độ xem: Lưới thẻ | Profile chuyên sâu | Bảng dữ liệu Data Sheet
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Các state quản trị bộ lọc tìm kiếm
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | EmployeeStatus>('all');

  // State Modal chi tiết nhân sự & Nhân sự đang chọn xem Profile
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Danh sách các vị trí công việc duy nhất (tách theo dấu phẩy từ cột position thật trên Supabase)
  const positions = useMemo(() => {
    const posSet = new Set<string>();
    employees.forEach((emp) => {
      if (emp.position && emp.position.trim()) {
        emp.position
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .forEach((p) => posSet.add(p));
      }
    });
    return Array.from(posSet).sort();
  }, [employees]);

  // Số liệu thống kê tự động tính toán theo dữ liệu thực tế từ API (theo video)
  const stats: EmployeeStats = useMemo(() => {
    return {
      total: employees.length,
      active: employees.filter(
        (e) => e.work_status === 'active' || (!e.work_status && e.status === 'active')
      ).length,
      inactive: employees.filter(
        (e) => e.work_status === 'inactive' || (!e.work_status && e.status === 'inactive')
      ).length,
      probation: employees.filter(
        (e) => e.work_status === 'probation' || (!e.work_status && e.status === 'probation')
      ).length,
      maternity: employees.filter((e) => e.work_status === 'maternity').length,
    };
  }, [employees]);

  // Danh sách nhân sự sau khi áp dụng bộ lọc: searchKeyword, selectedDepartment, selectedStatus
  const filteredEmployees = useMemo(() => {
    const rawKeyword = searchKeyword.trim().toLowerCase();
    const normalizedKeyword = removeVietnameseTones(rawKeyword);

    return employees.filter((emp) => {
      // 1. Tìm kiếm theo từ khóa (Tên, Mã số NV MS00x, hoặc CCCD)
      if (rawKeyword) {
        const rawName = (emp.full_name || '').toLowerCase();
        const normalizedName = removeVietnameseTones(rawName);
        const code = (emp.code || '').toLowerCase();
        const idCard = (emp.id_card_number || emp.id_card_no || '').toLowerCase();

        const matchesName =
          rawName.includes(rawKeyword) || normalizedName.includes(normalizedKeyword);
        const matchesCode = code.includes(rawKeyword);
        const matchesIdCard = idCard.includes(rawKeyword);

        if (!matchesName && !matchesCode && !matchesIdCard) {
          return false;
        }
      }

      // 2. Lọc theo Vị trí công việc (hỗ trợ nhiều vị trí ngăn cách bởi dấu phẩy)
      if (selectedDepartment && selectedDepartment !== 'all') {
        const empPositions = (emp.position || '')
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        if (!empPositions.includes(selectedDepartment)) {
          return false;
        }
      }

      // 3. Lọc theo Trạng thái hồ sơ
      if (
        selectedStatus &&
        selectedStatus !== 'all' &&
        emp.status !== selectedStatus
      ) {
        return false;
      }

      return true;
    });
  }, [employees, searchKeyword, selectedDepartment, selectedStatus]);

  // Xử lý khi bấm xem chi tiết: vừa lưu selectedEmployee vừa mở Modal hoặc chuyển sang tab Profile
  const handleViewDetail = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsModalOpen(true);
  };

  const handleSelectEmployeeForProfile = (employee: Employee) => {
    setSelectedEmployee(employee);
    setViewMode('profile');
  };

  // Đặt lại toàn bộ bộ lọc
  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedDepartment('all');
    setSelectedStatus('all');
  };

  return (
    <div className="space-y-5">
      {/* THANH ĐIỀU HƯỚNG 3 CHẾ ĐỘ XEM CHÍNH THEO VIDEO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm">
        <div className="flex items-center gap-3">
          <Segmented
            value={viewMode}
            onChange={(val) => setViewMode(val as ViewMode)}
            size="large"
            className="p-1 bg-slate-100 rounded-xl font-semibold text-xs md:text-sm"
            options={[
              {
                label: (
                  <span className="flex items-center gap-1.5 px-2 py-1">
                    <AppstoreOutlined className="text-blue-600" />
                    Quản lí nhân sự (Thẻ)
                  </span>
                ),
                value: 'grid',
              },
              {
                label: (
                  <span className="flex items-center gap-1.5 px-2 py-1">
                    <IdcardOutlined className="text-indigo-600" />
                    Profile nhân sự
                  </span>
                ),
                value: 'profile',
              },
              {
                label: (
                  <span className="flex items-center gap-1.5 px-2 py-1">
                    <TableOutlined className="text-emerald-600" />
                    Data Sheet (Bảng tổng hợp)
                  </span>
                ),
                value: 'datasheet',
              },
            ]}
          />
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            icon={<ReloadOutlined spin={isFetching} />}
            onClick={() => refetch()}
            loading={isFetching}
            className="text-slate-600 border-slate-300 hover:text-blue-600"
          >
            Làm mới
          </Button>

          {onAddNew && (
            <Button
              type="primary"
              icon={<UserAddOutlined />}
              onClick={onAddNew}
              className="bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-500/20"
            >
              Thêm nhân sự
            </Button>
          )}
        </div>
      </div>

      {/* THÔNG BÁO LỖI NẾU QUERY SUPABASE THẤT BẠI */}
      {isError && (
        <Alert
          type="error"
          showIcon
          className="rounded-xl border-red-200 bg-red-50"
          message="Lỗi truy vấn dữ liệu từ Supabase"
          description={
            <div className="space-y-2 text-xs">
              <p className="m-0">
                {(error as Error)?.message ||
                  'Không thể kết nối đến cơ sở dữ liệu Supabase. Vui lòng kiểm tra cấu hình URL và Anon Key trong .env.'}
              </p>
              <Button size="small" danger onClick={() => refetch()}>
                Thử kết nối lại
              </Button>
            </div>
          }
        />
      )}

      {/* HIỂN THỊ SPIN KHI ĐANG TẢI */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-16 flex flex-col items-center justify-center shadow-sm">
          <Spin size="large" />
          <div className="mt-4 text-sm font-medium text-slate-500">
            Đang tải dữ liệu hồ sơ nhân sự...
          </div>
        </div>
      ) : (
        <>
          {/* MÀN 1: QUẢN LÍ HỒ SƠ NHÂN SỰ DẠNG LƯỚI THẺ */}
          {viewMode === 'grid' && (
            <div className="space-y-5">
              <EmployeeFilterBar
                searchKeyword={searchKeyword}
                onSearchChange={setSearchKeyword}
                selectedDepartment={selectedDepartment}
                onDepartmentChange={setSelectedDepartment}
                departments={positions}
                selectedStatus={selectedStatus}
                onStatusChange={setSelectedStatus}
                stats={stats}
                onReset={handleResetFilters}
              />

              <div className="flex items-center justify-between mb-2 text-xs text-slate-500 px-1">
                <span>
                  Hiển thị <strong className="text-slate-800 font-semibold">{filteredEmployees.length}</strong> / {employees.length} nhân sự
                </span>
                {isFetching && !isLoading && (
                  <span className="text-blue-500 font-medium">Đang đồng bộ realtime...</span>
                )}
              </div>

              <EmployeeGrid
                employees={filteredEmployees}
                onViewDetail={handleViewDetail}
                onResetFilters={handleResetFilters}
                isFiltered={Boolean(
                  searchKeyword.trim() ||
                    selectedDepartment !== 'all' ||
                    selectedStatus !== 'all'
                )}
              />
            </div>
          )}

          {/* MÀN 2: PROFILE NHÂN SỰ CHUYÊN SÂU (THEO VIDEO GIÂY 0:24-0:29) */}
          {viewMode === 'profile' && (
            <EmployeeProfileView
              employees={employees}
              selectedEmployeeId={selectedEmployee?.id}
              onSelectEmployee={(emp) => setSelectedEmployee(emp)}
              onEdit={(emp) => {
                setSelectedEmployee(emp);
                setIsModalOpen(true);
              }}
            />
          )}

          {/* MÀN 3: BẢNG DỮ LIỆU TỔNG HỢP DATA SHEET (THEO VIDEO GIÂY 0:18-0:23) */}
          {viewMode === 'datasheet' && (
            <EmployeeDataSheet
              employees={employees}
              onViewEmployee={handleSelectEmployeeForProfile}
            />
          )}
        </>
      )}

      {/* MODAL CHI TIẾT HỒ SƠ & CHỈNH SỬA NHANH */}
      <EmployeeDetailModal
        employee={selectedEmployee}
        employeeId={selectedEmployee?.id}
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentUserRole={currentUserRole}
        onEmployeeUpdated={(updated) => {
          setSelectedEmployee(updated);
        }}
      />
    </div>
  );
};
