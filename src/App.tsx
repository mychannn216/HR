import React, { useState } from "react";
import { ConfigProvider, Layout, Menu, Alert, Spin, Button, Tag, Tooltip, message } from "antd";
import {
  TeamOutlined,
  CalculatorOutlined,
  AppstoreOutlined,
  LogoutOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import viVN from "antd/locale/vi_VN";
import type { Employee, UserProfile } from "./types";
import { EmployeeList } from "./pages/EmployeeList";
import { EmployeeForm } from "./pages/EmployeeForm";
import { MonthlySettlement } from "./pages/MonthlySettlement";
import { LoginPage } from "./pages/LoginPage";
import { EmployeeDirectoryPage } from "./features/employees";
import { isSupabaseConfigured } from "./services/supabaseClient";
import { clearSignedUrlCache } from "./services/storageService";
import { useRealtimeJobs } from "./hooks/useRealtimeJobs";
import { useAuth } from "./hooks/useAuth";

const { Header, Content, Footer } = Layout;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 60 * 5, // 5 phút cache
    },
  },
});

type AppView = "employees" | "directory" | "employee_create" | "employee_edit" | "settlement";

interface AuthenticatedAppProps {
  profile: UserProfile | null;
  userEmail?: string | null;
  onSignOut: () => Promise<void>;
}

const AuthenticatedApp: React.FC<AuthenticatedAppProps> = ({
  profile,
  userEmail,
  onSignOut,
}) => {
  const qc = useQueryClient();
  // Mặc định mở tab Hồ sơ nhân sự
  const [currentView, setCurrentView] = useState<AppView>("employees");
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Chỉ kích hoạt đồng bộ Realtime sau khi đã đăng nhập thành công
  useRealtimeJobs();

  const handleAddNewEmployee = () => {
    setEditingEmployee(null);
    setCurrentView("employee_create");
  };

  const handleEditEmployee = (emp: Employee) => {
    setEditingEmployee(emp);
    setCurrentView("employee_edit");
  };

  const handleEmployeeFormSuccess = () => {
    setEditingEmployee(null);
    setCurrentView("employees");
  };

  const handleEmployeeFormCancel = () => {
    setEditingEmployee(null);
    setCurrentView("employees");
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      qc.clear();
      clearSignedUrlCache();
      message.success("Đã đăng xuất an toàn.");
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : "Đăng xuất thất bại.");
    } finally {
      setSigningOut(false);
    }
  };

  // Xác định active menu key
  const getSelectedMenuKey = () => {
    if (currentView === "directory") return "directory";
    if (currentView.startsWith("employee")) return "employees";
    return "settlement";
  };

  const displayName = profile?.full_name || userEmail || "Tài khoản nội bộ";
  const roleLabel = profile?.role === "accountant" ? "Kế toán" : "Trưởng dự án";

  return (
    <Layout className="min-h-screen bg-slate-100">
      {/* HEADER THANH ĐIỀU HƯỚNG TINH GỌN */}
      <Header className="bg-white border-b border-slate-200 px-4 md:px-8 flex flex-wrap items-center justify-between sticky top-0 z-50 shadow-sm h-auto py-2 md:h-16 gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-md shadow-blue-500/20">
            PM
          </div>
          <div>
            <h1 className="text-sm md:text-base font-bold text-slate-800 leading-tight m-0">
              Quản lý Nhân sự & Quyết toán Dự án
            </h1>
            <p className="text-xs text-slate-400 m-0 hidden sm:block">
              Hồ sơ nhân sự • Giao Job • Đơn PO • Quyết toán
            </p>
          </div>
        </div>

        {/* 3 MENU ĐIỀU HƯỚNG CHÍNH + TÀI KHOẢN */}
        <div className="flex items-center gap-3 my-1 md:my-0 flex-wrap">
          <Menu
            mode="horizontal"
            disabledOverflow={true}
            selectedKeys={[getSelectedMenuKey()]}
            className="border-none font-semibold text-sm bg-transparent"
            style={{ minWidth: 440, lineHeight: "60px" }}
            items={[
              {
                key: "employees",
                icon: <TeamOutlined className="text-base" />,
                label: "Hồ sơ nhân sự",
                onClick: () => setCurrentView("employees"),
              },
              {
                key: "directory",
                icon: <AppstoreOutlined className="text-base" />,
                label: "Danh bạ thẻ (Mới)",
                onClick: () => setCurrentView("directory"),
              },
              {
                key: "settlement",
                icon: <CalculatorOutlined className="text-base" />,
                label: "Quyết toán tháng",
                onClick: () => setCurrentView("settlement"),
              },
            ]}
          />

          <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
            <div className="hidden lg:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-slate-700 max-w-[160px] truncate flex items-center gap-1">
                <UserOutlined className="text-blue-500" />
                {displayName}
              </span>
              <Tag color={profile?.role === "accountant" ? "blue" : "cyan"} className="m-0 text-[10px] leading-4 px-1.5">
                {roleLabel}
              </Tag>
            </div>
            <Tooltip title={`Đăng xuất (${userEmail || displayName})`}>
              <Button
                size="small"
                icon={<LogoutOutlined />}
                loading={signingOut}
                onClick={handleLogout}
                className="text-slate-600 hover:text-red-600 border-slate-300"
              >
                <span className="hidden sm:inline">Đăng xuất</span>
              </Button>
            </Tooltip>
          </div>
        </div>
      </Header>

      {/* NỘI DUNG CHÍNH */}
      <Content className="p-4 md:p-8 max-w-7xl mx-auto w-full">
        {!isSupabaseConfigured && (
          <Alert
            type="warning"
            showIcon
            className="mb-6 shadow-sm border-amber-300 bg-amber-50"
            message="Chưa kết nối dự án Supabase thực tế"
            description={
              <div className="text-xs text-slate-700">
                Ứng dụng hiện đang dùng đường dẫn mẫu trong file{" "}
                <code className="bg-amber-100 px-1 py-0.5 rounded">.env</code>.
                Để tạo hồ sơ nhân sự, lưu ảnh CCCD và nhập job thành công, bạn
                cần điền{" "}
                <code className="font-semibold">VITE_SUPABASE_URL</code> và{" "}
                <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> từ
                Supabase Dashboard và thực thi file{" "}
                <code className="font-semibold">supabase/schema.sql</code>.
              </div>
            }
          />
        )}

        {/* VIEW HỒ SƠ NHÂN SỰ (Tích hợp Quản lý Job & PO dạng Drawer) */}
        {currentView === "employees" && (
          <EmployeeList
            onAddNew={handleAddNewEmployee}
            onEdit={handleEditEmployee}
          />
        )}

        {/* VIEW DANH BẠ HỒ SƠ DẠNG LƯỚI THẺ */}
        {currentView === "directory" && (
          <EmployeeDirectoryPage
            onAddNew={handleAddNewEmployee}
            currentUserRole={profile?.role}
          />
        )}

        {/* VIEW TẠO MỚI / CHỈNH SỬA NHÂN SỰ */}
        {(currentView === "employee_create" ||
          currentView === "employee_edit") && (
          <div className="max-w-4xl mx-auto">
            <EmployeeForm
              initialData={editingEmployee}
              onSuccess={handleEmployeeFormSuccess}
              onCancel={handleEmployeeFormCancel}
            />
          </div>
        )}

        {/* VIEW QUYẾT TOÁN THÁNG */}
        {currentView === "settlement" && <MonthlySettlement />}
      </Content>

      {/* FOOTER */}
      <Footer className="text-center text-xs text-slate-400 bg-transparent py-6">
        Hệ thống Quản lý Nhân sự & Quyết toán Dự án © {new Date().getFullYear()}{" "}
        — Khen Trà My xinh mỗi ngày để được tăng lương
      </Footer>
    </Layout>
  );
};

export const AppContent: React.FC = () => {
  const { session, user, profile, loading, signIn, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center gap-3">
        <Spin size="large" />
        <span className="text-xs font-medium text-slate-500">
          Đang kiểm tra phiên đăng nhập...
        </span>
      </div>
    );
  }

  if (!session) {
    return <LoginPage onLogin={signIn} />;
  }

  return (
    <AuthenticatedApp
      profile={profile}
      userEmail={user?.email}
      onSignOut={signOut}
    />
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        locale={viVN}
        theme={{
          token: {
            colorPrimary: "#1677ff",
            borderRadius: 8,
            fontFamily:
              'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          },
        }}
      >
        <AppContent />
      </ConfigProvider>
    </QueryClientProvider>
  );
};

export default App;
