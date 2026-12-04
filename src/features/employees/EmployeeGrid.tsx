import React from 'react';
import { Empty, Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Employee } from './types';
import { EmployeeCard } from './EmployeeCard';

interface EmployeeGridProps {
  employees: Employee[];
  onViewDetail: (employee: Employee) => void;
  onResetFilters?: () => void;
  isFiltered?: boolean;
}

export const EmployeeGrid: React.FC<EmployeeGridProps> = ({
  employees,
  onViewDetail,
  onResetFilters,
  isFiltered,
}) => {
  if (employees.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-sm">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <div className="space-y-1">
              <p className="text-slate-700 font-semibold text-base m-0">
                Không tìm thấy nhân sự phù hợp
              </p>
              <p className="text-slate-400 text-sm m-0">
                {isFiltered
                  ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh các bộ lọc chức danh/trạng thái.'
                  : 'Hiện chưa có hồ sơ nhân sự nào trong danh sách.'}
              </p>
            </div>
          }
        >
          {isFiltered && onResetFilters && (
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={onResetFilters}
              className="mt-3 bg-blue-600 hover:bg-blue-700"
            >
              Xóa bộ lọc để xem tất cả
            </Button>
          )}
        </Empty>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {employees.map((employee) => (
        <EmployeeCard
          key={employee.id}
          employee={employee}
          onViewDetail={onViewDetail}
        />
      ))}
    </div>
  );
};
