import React, { useState } from 'react';
import { Form, Input, Button, Alert, Typography } from 'antd';
import { LockOutlined, MailOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { isSupabaseConfigured } from '../services/supabaseClient';

const { Title, Text } = Typography;

interface LoginPageProps {
  onLogin: (email: string, password: string) => Promise<void>;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFinish = async (values: { email: string; password: string }) => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await onLogin(values.email, values.password);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Đăng nhập thất bại, vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/50 to-indigo-100/60 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 p-7 sm:p-9">
        {/* LOGO & TIÊU ĐỀ */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-black text-2xl shadow-lg shadow-blue-500/25 mb-4">
            PM
          </div>
          <Title level={4} className="!m-0 !text-slate-800 !font-bold">
            Quản lý Nhân sự & Quyết toán
          </Title>
          <Text className="text-xs text-slate-500 mt-1.5">
            Đăng nhập bằng tài khoản nội bộ để truy cập dữ liệu hồ sơ & CCCD
          </Text>
        </div>

        {!isSupabaseConfigured && (
          <Alert
            type="warning"
            showIcon
            className="mb-5 rounded-xl"
            message="Chưa cấu hình Supabase"
            description="Vui lòng kiểm tra VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env."
          />
        )}

        {errorMessage && (
          <Alert
            type="error"
            showIcon
            closable
            onClose={() => setErrorMessage(null)}
            className="mb-5 rounded-xl"
            message={errorMessage}
          />
        )}

        {/* FORM ĐĂNG NHẬP */}
        <Form
          layout="vertical"
          onFinish={handleFinish}
          requiredMark={false}
          size="large"
        >
          <Form.Item
            name="email"
            label={<span className="text-xs font-semibold text-slate-600">Email nội bộ</span>}
            rules={[
              { required: true, message: 'Vui lòng nhập email đăng nhập' },
              { type: 'email', message: 'Định dạng email không hợp lệ' },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-slate-400 mr-1" />}
              placeholder="name@company.vn"
              autoComplete="email"
              className="rounded-xl"
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={<span className="text-xs font-semibold text-slate-600">Mật khẩu</span>}
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400 mr-1" />}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              className="rounded-xl"
            />
          </Form.Item>

          <Form.Item className="mb-4 mt-6">
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={submitting}
              disabled={!isSupabaseConfigured}
              className="h-11 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20"
            >
              Đăng nhập hệ thống
            </Button>
          </Form.Item>
        </Form>

        {/* GHI CHÚ BẢO MẬT */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
          <SafetyCertificateOutlined className="text-emerald-500 text-sm mt-0.5 flex-shrink-0" />
          <span>
            Hệ thống bảo vệ dữ liệu nhân sự bằng Supabase Auth, RLS và kho ảnh CCCD riêng tư. Tài khoản được cấp bởi quản trị viên trên Supabase Dashboard.
          </span>
        </div>
      </div>
    </div>
  );
};
