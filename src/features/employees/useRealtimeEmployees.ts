import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../services/supabaseClient';

/**
 * Hook lắng nghe sự kiện Realtime từ Supabase cho bảng public.employees
 * Tự động đồng bộ và làm mới danh sách nhân sự tức thời khi có thêm mới, sửa đổi hoặc xóa
 */
export function useRealtimeEmployees() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('public:employees')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'employees' },
        (payload) => {
          console.log('[Supabase Realtime] Sự kiện thay đổi trên public.employees:', payload.eventType);
          // Làm mới toàn bộ query cache có queryKey bắt đầu bằng ['employees']
          queryClient.invalidateQueries({ queryKey: ['employees'] });
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

