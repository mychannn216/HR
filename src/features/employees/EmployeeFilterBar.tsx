import React from "react";
import { Input, Select, Button, Tooltip } from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import { EmployeeStatus, EmployeeStats } from "./types";

interface EmployeeFilterBarProps {
  searchKeyword?: string;
  searchTerm?: string;
  onSearchChange: (value: string) => void;
  selectedDepartment: string;
  onDepartmentChange: (value: string) => void;
  departments: string[];
  selectedStatus: "all" | EmployeeStatus;
  onStatusChange: (value: "all" | EmployeeStatus) => void;
  stats: EmployeeStats;
  onReset: () => void;
}

export const EmployeeFilterBar: React.FC<EmployeeFilterBarProps> = ({
  searchKeyword,
  searchTerm,
  onSearchChange,
  selectedDepartment,
  onDepartmentChange,
  departments,
  selectedStatus,
  onStatusChange,
  stats,
  onReset,
}) => {
  const keyword =
    searchKeyword !== undefined ? searchKeyword : searchTerm || "";
  const isFiltered = Boolean(
    keyword.trim() || selectedDepartment !== "all" || selectedStatus !== "all",
  );

  return (
    <div className="bg-white rounded-2xl p-4 md:p-5 border border-slate-200/90 shadow-sm mb-6 space-y-4">
      {/* BANNER TIÊU ĐỀ THEO VIDEO */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-xl px-5 py-3 text-white flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <AppstoreOutlined className="text-blue-400 text-lg" />
          <h2 className="text-sm md:text-base font-extrabold tracking-wide uppercase m-0 text-white">
            QUẢN LÍ HỒ SƠ NHÂN SỰ{" "}
            <span className="text-blue-300 font-normal text-xs md:text-sm"></span>
          </h2>
        </div>
        <span className="text-[11px] text-blue-200/80 font-mono hidden sm:inline-block">
          Cập nhật thời gian thực
        </span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* KHỐI BỘ LỌC TÌM KIẾM BÊN TRÁI (THEO VIDEO) */}
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Dropdown lọc theo VỊ TRÍ CÔNG VIỆC */}
          <div className="w-full sm:w-56">
            <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
              Vị trí công việc:
            </div>
            <Select
              value={selectedDepartment}
              onChange={onDepartmentChange}
              className="w-full"
              placeholder="Chọn vị trí"
              options={[
                { label: "Tất cả vị trí", value: "all" },
                ...departments.map((dept) => ({ label: dept, value: dept })),
              ]}
            />
          </div>

          {/* Ô Tìm kiếm nhanh - Nhân sự (Chuẩn video) */}
          <div className="w-full sm:w-72">
            <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
              Tìm kiếm nhanh - Nhân sự:
            </div>
            <Input
              allowClear
              placeholder="Nhập tên hoặc mã NV..."
              prefix={<SearchOutlined className="text-slate-400 mr-1" />}
              value={keyword}
              onChange={(e) => onSearchChange(e.target.value)}
              className="rounded-lg shadow-none hover:border-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Dropdown lọc theo Trạng thái hồ sơ */}
          <div className="w-full sm:w-44">
            <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
              Trạng thái:
            </div>
            <Select
              value={selectedStatus}
              onChange={onStatusChange}
              className="w-full"
              options={[
                { label: "Tất cả trạng thái", value: "all" },
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Đang làm
                    </span>
                  ),
                  value: "active",
                },
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-amber-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Thử việc
                    </span>
                  ),
                  value: "probation",
                },
                {
                  label: (
                    <span className="flex items-center gap-1.5 text-red-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Đã nghỉ việc
                    </span>
                  ),
                  value: "inactive",
                },
              ]}
            />
          </div>

          {/* Nút Đặt lại bộ lọc */}
          {isFiltered && (
            <div className="self-end pb-0.5">
              <Tooltip title="Đặt lại toàn bộ bộ lọc">
                <Button
                  icon={<ReloadOutlined />}
                  onClick={onReset}
                  type="text"
                  className="text-slate-500 hover:text-blue-600"
                >
                  Đặt lại
                </Button>
              </Tooltip>
            </div>
          )}
        </div>

        {/* KHỐI THỐNG KÊ NHÂN SỰ BÊN PHẢI (CHUẨN VIDEO GIÂY 0:11) */}
        <div className="flex-shrink-0 bg-slate-50/80 border border-slate-200/90 rounded-xl p-3 min-w-[220px]">
          <div className="text-xs font-bold text-slate-700 uppercase tracking-tight mb-2 flex items-center justify-between border-b border-slate-200/60 pb-1.5">
            <span>Thống kê nhân sự</span>
            <span className="text-[10px] text-slate-400 font-normal">
              Realtime
            </span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                Tổng số nhân sự:
              </span>
              <strong className="font-bold text-slate-900">
                {stats.total}
              </strong>
            </div>

            <div className="flex items-center justify-between text-slate-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Nhân sự nghỉ:
              </span>
              <strong className="font-bold text-red-600">
                {stats.inactive}
              </strong>
            </div>

            <div className="flex items-center justify-between text-slate-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Nhân sự đang làm:
              </span>
              <strong className="font-bold text-emerald-600">
                {stats.active}
              </strong>
            </div>

            {stats.maternity !== undefined && stats.maternity > 0 && (
              <div className="flex items-center justify-between text-slate-700">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Nghỉ thai sản:
                </span>
                <strong className="font-bold text-amber-600">
                  {stats.maternity}
                </strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
