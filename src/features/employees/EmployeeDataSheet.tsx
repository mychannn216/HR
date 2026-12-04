import React, { useState, useMemo } from 'react';
import { Table, Input, Select, Tag, Button, Tooltip, message } from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  FileExcelOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { Employee, WorkStatus, getAgeGroup, getSeniorityGroup } from './types';

interface EmployeeDataSheetProps {
  employees: Employee[];
  onViewEmployee: (emp: Employee) => void;
}

export const EmployeeDataSheet: React.FC<EmployeeDataSheetProps> = ({
  employees,
  onViewEmployee,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // Danh sách phòng ban
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);

  // Lọc dữ liệu
  const filteredData = useMemo(() => {
    return employees.filter((emp) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const matchName = emp.full_name.toLowerCase().includes(term);
        const matchCode = (emp.code || '').toLowerCase().includes(term);
        const matchPhone = (emp.phone || '').includes(term);
        if (!matchName && !matchCode && !matchPhone) return false;
      }

      if (selectedDept !== 'all' && emp.department !== selectedDept) {
        return false;
      }

      if (selectedStatus !== 'all') {
        const currentWorkStatus =
          emp.work_status ||
          (emp.status === 'inactive' ? 'inactive' : 'active');
        if (currentWorkStatus !== selectedStatus) return false;
      }

      return true;
    });
  }, [employees, searchTerm, selectedDept, selectedStatus]);

  // Xuất file Excel chuẩn bảng dữ liệu như video
  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      message.loading({ content: 'Đang chuẩn bị file Excel...', key: 'excelExport' });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Data Nhân Sự');

      // Định dạng Header
      worksheet.columns = [
        { header: 'MS', key: 'code', width: 12 },
        { header: 'Tên nhân viên', key: 'name', width: 26 },
        { header: 'Giới tính', key: 'gender', width: 12 },
        { header: 'Vị trí chức danh', key: 'position', width: 26 },
        { header: 'Phòng ban', key: 'department', width: 22 },
        { header: 'Ngày sinh', key: 'dob', width: 15 },
        { header: 'Số điện thoại', key: 'phone', width: 16 },
        { header: 'Ngày vào làm', key: 'join_date', width: 15 },
        { header: 'Ngày nghỉ', key: 'leave_date', width: 15 },
        { header: 'Tốt nghiệp', key: 'education', width: 16 },
        { header: 'Tình trạng', key: 'status', width: 16 },
        { header: 'Độ tuổi', key: 'age_group', width: 12 },
        { header: 'Thâm niên', key: 'seniority', width: 14 },
        { header: 'Hợp đồng', key: 'contract', width: 16 },
      ];

      // Style dòng tiêu đề
      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' }, // Navy blue
      };

      filteredData.forEach((emp) => {
        worksheet.addRow({
          code: emp.code || 'MS000',
          name: emp.full_name,
          gender: emp.gender || '',
          position: emp.position || '',
          department: emp.department || '',
          dob: emp.dob ? dayjs(emp.dob).format('DD/MM/YYYY') : '',
          phone: emp.phone || '',
          join_date: emp.join_date ? dayjs(emp.join_date).format('DD/MM/YYYY') : '',
          leave_date: emp.leave_date ? dayjs(emp.leave_date).format('DD/MM/YYYY') : '',
          education: emp.education || '',
          status:
            emp.work_status === 'inactive'
              ? 'Đã nghỉ việc'
              : emp.work_status === 'maternity'
              ? 'Nghỉ thai sản'
              : emp.work_status === 'probation'
              ? 'Thử việc'
              : 'Đang làm',
          age_group: getAgeGroup(emp.dob),
          seniority: getSeniorityGroup(emp.join_date, emp.leave_date),
          contract: emp.contract_type || '',
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      saveAs(blob, `Ho_so_nhan_su_tong_hop_${dayjs().format('YYYYMMDD')}.xlsx`);

      message.success({ content: 'Xuất file Excel thành công!', key: 'excelExport' });
    } catch (err: any) {
      console.error(err);
      message.error({ content: `Lỗi xuất file: ${err.message}`, key: 'excelExport' });
    } finally {
      setIsExportingExcel(false);
    }
  };

  const columns = [
    {
      title: 'MS',
      dataIndex: 'code',
      key: 'code',
      width: 90,
      render: (code: string) => (
        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
          {code || 'MS000'}
        </span>
      ),
    },
    {
      title: 'Tên nhân viên',
      dataIndex: 'full_name',
      key: 'full_name',
      width: 190,
      render: (name: string, record: Employee) => (
        <div
          onClick={() => onViewEmployee(record)}
          className="font-bold text-slate-800 hover:text-blue-600 cursor-pointer transition-colors"
        >
          {name}
        </div>
      ),
    },
    {
      title: 'Giới tính',
      dataIndex: 'gender',
      key: 'gender',
      width: 90,
      render: (gender?: string) =>
        gender ? (
          <Tag color={gender === 'Nữ' ? 'magenta' : 'blue'} className="m-0 font-medium text-xs">
            {gender}
          </Tag>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      title: 'Vị trí chức danh',
      dataIndex: 'position',
      key: 'position',
      width: 180,
      render: (pos: string) =>
        pos ? (
          <span className="font-medium text-slate-700">{pos}</span>
        ) : (
          <span className="text-slate-400 italic text-xs">Chưa phân công</span>
        ),
    },
    {
      title: 'Phòng ban',
      dataIndex: 'department',
      key: 'department',
      width: 170,
      render: (dept: string) => <span className="text-slate-600">{dept || '—'}</span>,
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 110,
      render: (dob: string) => (
        <span className="font-mono text-slate-600">
          {dob ? dayjs(dob).format('DD/MM/YYYY') : '—'}
        </span>
      ),
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone: string) => (
        <span className="font-mono text-slate-600">{phone || '—'}</span>
      ),
    },
    {
      title: 'Ngày vào làm',
      dataIndex: 'join_date',
      key: 'join_date',
      width: 120,
      render: (d: string) => (
        <span className="font-mono text-slate-700">
          {d ? dayjs(d).format('DD/MM/YYYY') : '—'}
        </span>
      ),
    },
    {
      title: 'Tốt nghiệp',
      dataIndex: 'education',
      key: 'education',
      width: 120,
      render: (edu: string) => <span className="text-slate-600">{edu || '—'}</span>,
    },
    {
      title: 'Tình trạng',
      key: 'work_status',
      width: 130,
      render: (_: any, record: Employee) => {
        const ws: WorkStatus =
          record.work_status ||
          (record.status === 'inactive' ? 'inactive' : 'active');
        if (ws === 'inactive') {
          return <Tag color="error">Đã nghỉ việc</Tag>;
        }
        if (ws === 'maternity') {
          return <Tag color="warning">Nghỉ thai sản</Tag>;
        }
        return <Tag color="success">Đang làm</Tag>;
      },
    },
    {
      title: 'Độ tuổi',
      key: 'age_group',
      width: 100,
      render: (_: any, record: Employee) => (
        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs">
          {getAgeGroup(record.dob)}
        </span>
      ),
    },
    {
      title: 'Thâm niên',
      key: 'seniority',
      width: 110,
      render: (_: any, record: Employee) => (
        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium text-xs">
          {getSeniorityGroup(record.join_date, record.leave_date)}
        </span>
      ),
    },
    {
      title: 'Hợp đồng',
      dataIndex: 'contract_type',
      key: 'contract_type',
      width: 120,
      render: (c: string) => (
        <span className="text-xs text-slate-600">{c || 'Chính thức'}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      fixed: 'right' as const,
      width: 80,
      render: (_: any, record: Employee) => (
        <Tooltip title="Xem chi tiết hồ sơ">
          <Button
            size="small"
            type="text"
            icon={<EyeOutlined className="text-blue-600" />}
            onClick={() => onViewEmployee(record)}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
      {/* THANH TÌM KIẾM & BỘ LỌC DÀNH CHO BẢNG DATA SHEET */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Input
            allowClear
            placeholder="Tìm theo tên, mã NV, SĐT..."
            prefix={<SearchOutlined className="text-slate-400" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64 rounded-lg"
          />

          <Select
            value={selectedDept}
            onChange={setSelectedDept}
            className="w-48"
            options={[
              { label: 'Tất cả phòng ban', value: 'all' },
              ...departments.map((d) => ({ label: d, value: d })),
            ]}
          />

          <Select
            value={selectedStatus}
            onChange={setSelectedStatus}
            className="w-40"
            options={[
              { label: 'Tất cả tình trạng', value: 'all' },
              { label: 'Đang làm', value: 'active' },
              { label: 'Nghỉ thai sản', value: 'maternity' },
              { label: 'Đã nghỉ việc', value: 'inactive' },
            ]}
          />

          {(searchTerm || selectedDept !== 'all' || selectedStatus !== 'all') && (
            <Button
              icon={<ReloadOutlined />}
              onClick={() => {
                setSearchTerm('');
                setSelectedDept('all');
                setSelectedStatus('all');
              }}
              type="text"
            >
              Đặt lại
            </Button>
          )}
        </div>

        <Button
          icon={<FileExcelOutlined className="text-emerald-600" />}
          loading={isExportingExcel}
          onClick={handleExportExcel}
          className="border-slate-300 text-slate-700 hover:text-emerald-600"
        >
          Xuất Excel ({filteredData.length})
        </Button>
      </div>

      {/* BẢNG DỮ LIỆU TỔNG HỢP VỚI THANH CUỘN NGANG */}
      <div className="overflow-x-auto">
        <Table
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          pagination={{ pageSize: 10, showSizeChanger: true }}
          size="middle"
          scroll={{ x: 1600 }}
          className="border border-slate-100 rounded-xl overflow-hidden"
        />
      </div>
    </div>
  );
};
