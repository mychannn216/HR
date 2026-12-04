import { supabase } from './supabaseClient';

export type StorageFolder = 'cccd-front' | 'cccd-back' | 'qr-code' | 'documents';

export interface UploadResult {
  publicUrl: string;
  path: string;
}

const BUCKET_NAME = 'employee-docs';
const DEFAULT_SIGNED_URL_EXPIRY_SEC = 3600; // 1 giờ
const CACHE_BUFFER_MS = 5 * 60 * 1000; // Làm mới trước khi hết hạn 5 phút

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Xóa toàn bộ bộ nhớ đệm Signed URL (gọi khi người dùng đăng xuất)
 */
export function clearSignedUrlCache(): void {
  signedUrlCache.clear();
}

/**
 * Tách đường dẫn file nội bộ trong bucket 'employee-docs' từ cả:
 * - Đường dẫn tương đối: 'cccd-front/123_img.png'
 * - Full Supabase public/signed URL: 'https://<ref>.supabase.co/storage/v1/object/public/employee-docs/cccd-front/123_img.png'
 * Trả về null nếu là URL bên ngoài (Unsplash, VietQR, data:, blob:...) hoặc rỗng.
 */
export function extractStoragePath(pathOrUrl?: string | null): string | null {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return null;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const marker = `/${BUCKET_NAME}/`;
    const idx = trimmed.indexOf(marker);
    if (idx === -1) {
      return null; // Link ảnh bên ngoài, không thuộc Supabase Storage
    }
    const rawPath = trimmed.slice(idx + marker.length).split('?')[0];
    try {
      return decodeURIComponent(rawPath).replace(/^\/+/, '') || null;
    } catch {
      return rawPath.replace(/^\/+/, '') || null;
    }
  }

  return trimmed.replace(/^employee-docs\//, '').replace(/^\/+/, '') || null;
}

/**
 * Upload file lên Supabase Storage bucket 'employee-docs'
 * Trả về đường dẫn path chuẩn trong bucket (tương thích cả bucket Private và Public)
 */
export async function uploadEmployeeFile(
  file: File,
  folder: StorageFolder = 'documents'
): Promise<string> {
  if (!file) {
    throw new Error('Vui lòng chọn file hợp lệ để tải lên.');
  }

  // Chuẩn hóa tên file để tránh lỗi ký tự đặc biệt hoặc tiếng Việt có dấu
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const sanitizedFileName = file.name
    .replace(/[^a-zA-Z0-9.]/g, '_')
    .toLowerCase();
  const filePath = `${folder}/${timestamp}_${randomSuffix}_${sanitizedFileName}`;

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || 'image/png',
    });

  if (error) {
    console.error('Supabase Storage upload error:', error);
    throw new Error(`Upload file thất bại: ${error.message}`);
  }

  return data.path;
}

/**
 * Xóa file khỏi Supabase Storage theo public URL hoặc đường dẫn file
 */
export async function deleteEmployeeFile(urlOrPath: string): Promise<void> {
  if (!urlOrPath) return;

  try {
    const filePath = extractStoragePath(urlOrPath);
    if (!filePath) return;

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);

    if (error) {
      console.warn('Lỗi khi xóa file storage:', error.message);
    } else {
      signedUrlCache.delete(filePath);
    }
  } catch (err) {
    console.warn('Không thể xóa file storage:', err);
  }
}

/**
 * Lấy Public URL từ file path trong Supabase Storage bucket 'employee-docs' (dùng làm fallback)
 */
export function getStoragePublicUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const cleanPath = extractStoragePath(trimmed);
  if (!cleanPath) return '';

  try {
    const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(cleanPath);
    return data?.publicUrl || '';
  } catch (err) {
    console.warn('Lỗi lấy public URL từ Supabase storage:', err);
    return '';
  }
}

/**
 * Lấy URL hiển thị ảnh an toàn (tự động tạo Signed URL có thời hạn cho bucket Private).
 * - Nếu là link ngoài (Unsplash, VietQR...): trả về nguyên vẹn.
 * - Nếu là path hoặc link Supabase Storage thuộc 'employee-docs': tạo Signed URL (có cache).
 */
export async function resolveStorageUrl(
  pathOrUrl?: string | null,
  expiresInSeconds: number = DEFAULT_SIGNED_URL_EXPIRY_SEC
): Promise<string> {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';

  const storagePath = extractStoragePath(trimmed);
  if (!storagePath) {
    // Link ảnh ngoài hoặc data/blob URL
    return trimmed;
  }

  // Kiểm tra cache còn hạn
  const cached = signedUrlCache.get(storagePath);
  if (cached && Date.now() < cached.expiresAt - CACHE_BUFFER_MS) {
    return cached.url;
  }

  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (!error && data?.signedUrl) {
      signedUrlCache.set(storagePath, {
        url: data.signedUrl,
        expiresAt: Date.now() + expiresInSeconds * 1000,
      });
      return data.signedUrl;
    }
  } catch (err) {
    console.warn('Không thể tạo Signed URL, dùng fallback public URL:', err);
  }

  return getStoragePublicUrl(storagePath);
}
