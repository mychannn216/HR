import { useState, useEffect } from 'react';
import {
  extractStoragePath,
  resolveStorageUrl,
} from '../services/storageService';

/**
 * Hook React tự động phân giải đường dẫn ảnh trong Supabase Storage (Private bucket)
 * sang Signed URL có thời hạn. Link ảnh bên ngoài (Unsplash, VietQR...) được trả về ngay lập tức.
 */
export function useSignedUrl(pathOrUrl?: string | null): string {
  const [resolvedUrl, setResolvedUrl] = useState<string>(() => {
    if (!pathOrUrl) return '';
    // Nếu là link bên ngoài thì hiển thị ngay không cần chờ async
    return extractStoragePath(pathOrUrl) ? '' : pathOrUrl.trim();
  });

  useEffect(() => {
    if (!pathOrUrl || !pathOrUrl.trim()) {
      setResolvedUrl('');
      return;
    }

    const storagePath = extractStoragePath(pathOrUrl);
    if (!storagePath) {
      setResolvedUrl(pathOrUrl.trim());
      return;
    }

    let cancelled = false;
    resolveStorageUrl(pathOrUrl).then((url) => {
      if (!cancelled) {
        setResolvedUrl(url);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pathOrUrl]);

  return resolvedUrl;
}
