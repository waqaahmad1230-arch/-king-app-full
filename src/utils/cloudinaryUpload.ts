/**
 * KING Shop Cloudinary Upload Service
 * Handles direct unsigned uploads to Cloudinary with preset 'kingtube'
 * Cloud Name: xb0o3xwi
 * Preset: kingtube
 * Supports images (max 10MB) and videos (max 50MB) with upload progress
 */

export const CLOUDINARY_CLOUD_NAME = 'xb0o3xwi';
export const CLOUDINARY_PRESET = 'kingtube';

export interface UploadProgressCallback {
  (percent: number, statusText: string): void;
}

export const SHOWCASE_MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const SHOWCASE_MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const IMAGE_MIME_ALLOWLIST = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/gif',
]);

const VIDEO_MIME_ALLOWLIST = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
  'video/3gpp',
  'video/mpeg',
]);

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i;
const VIDEO_EXT_REGEX = /\.(mp4|mov|webm|m4v|3gp|mpeg|mpg)$/i;

export function inferGalleryMediaType(file: Pick<File, 'type' | 'name'>): 'image' | 'video' | 'unsupported' {
  const mime = String(file?.type || '').split(';')[0].trim().toLowerCase();
  const name = String(file?.name || '').trim().toLowerCase();

  if (mime === 'image/svg+xml' || name.endsWith('.svg')) {
    return 'unsupported';
  }
  if (mime.startsWith('image/') && IMAGE_MIME_ALLOWLIST.has(mime)) {
    return 'image';
  }
  if (mime.startsWith('video/') && VIDEO_MIME_ALLOWLIST.has(mime)) {
    return 'video';
  }
  if (mime.startsWith('image/')) {
    return 'image';
  }
  if (mime.startsWith('video/')) {
    return 'video';
  }
  if (!mime && IMAGE_EXT_REGEX.test(name)) {
    return 'image';
  }
  if (!mime && VIDEO_EXT_REGEX.test(name)) {
    return 'video';
  }
  return 'unsupported';
}

export function isTrustedPermanentMediaUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('blob:') ||
    lower.startsWith('data:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('file:')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateShowcaseMediaFile(
  file: Pick<File, 'type' | 'name' | 'size'>,
  expectedType?: 'image' | 'video'
): { valid: boolean; detectedType?: 'image' | 'video'; error?: string } {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    return { valid: false, error: `Selected file "${file?.name || 'media'}" is empty or unreadable.` };
  }

  const detected = inferGalleryMediaType(file);
  if (detected === 'unsupported') {
    return {
      valid: false,
      error: `Unsupported file format for "${file.name}". Allowed: JPG, PNG, WebP, HEIC photos or MP4, MOV, WebM videos.`,
    };
  }

  if (expectedType && detected !== expectedType) {
    return {
      valid: false,
      error:
        expectedType === 'image'
          ? `File "${file.name}" is not a supported image format.`
          : `File "${file.name}" is not a supported video format.`,
    };
  }

  if (detected === 'image' && file.size > SHOWCASE_MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `Image "${file.name}" exceeds the 10MB upload limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
    };
  }

  if (detected === 'video' && file.size > SHOWCASE_MAX_VIDEO_BYTES) {
    return {
      valid: false,
      error: `Video "${file.name}" exceeds the 50MB upload limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
    };
  }

  return { valid: true, detectedType: detected };
}

export function validateProductFile(file: File, type: 'image' | 'video'): { valid: boolean; error?: string } {
  const result = validateShowcaseMediaFile(file, type);
  return { valid: result.valid, ...(result.error ? { error: result.error } : {}) };
}

/**
 * Uploads a single file to Cloudinary (image or video resource) using XMLHttpRequest for progress tracking with fetch fallback
 */
export async function uploadFileToCloudinary(
  file: File,
  resourceType: 'image' | 'video',
  onProgress?: UploadProgressCallback
): Promise<string> {
  const validation = validateProductFile(file, resourceType);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid file format or size');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;

  // If XMLHttpRequest is not available in current JS runtime (e.g. Node.js test runner), use Fetch API
  if (typeof XMLHttpRequest === 'undefined') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_PRESET);

    if (onProgress) onProgress(30, `Uploading ${file.name}...`);
    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    const json = await res.json();
    if (res.ok && json.secure_url) {
      if (onProgress) onProgress(100, `Uploaded ${file.name}`);
      return json.secure_url;
    }
    throw new Error(json.error?.message || `Upload failed for ${file.name}`);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();

    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_PRESET);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent, `Uploading ${file.name} (${percent}%)...`);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          if (response.secure_url) {
            if (onProgress) onProgress(100, `Uploaded ${file.name}`);
            resolve(response.secure_url);
          } else {
            reject(new Error(response.error?.message || 'Cloudinary did not return a secure URL'));
          }
        } catch (e) {
          reject(new Error('Failed to parse Cloudinary response'));
        }
      } else {
        try {
          const response = JSON.parse(xhr.responseText);
          reject(new Error(response.error?.message || `Upload failed with status ${xhr.status}`));
        } catch {
          reject(new Error(`Upload failed with HTTP status ${xhr.status}`));
        }
      }
    };

    xhr.onerror = async () => {
      // Fallback to Fetch API if XHR network event fails
      try {
        if (onProgress) onProgress(50, `Retrying ${file.name}...`);
        const fallbackForm = new FormData();
        fallbackForm.append('file', file);
        fallbackForm.append('upload_preset', CLOUDINARY_PRESET);

        const fetchRes = await fetch(endpoint, {
          method: 'POST',
          body: fallbackForm,
        });

        const fetchJson = await fetchRes.json();
        if (fetchRes.ok && fetchJson.secure_url) {
          if (onProgress) onProgress(100, `Uploaded ${file.name}`);
          resolve(fetchJson.secure_url);
        } else {
          reject(new Error(fetchJson.error?.message || `Upload failed for ${file.name}`));
        }
      } catch (fallbackErr: any) {
        reject(new Error(`Network error uploading ${file.name}: ${fallbackErr.message || 'Connection failed'}`));
      }
    };

    xhr.open('POST', endpoint, true);
    xhr.send(formData);
  });
}

/**
 * Uploads multiple files sequentially with overall progress callbacks
 */
export async function uploadBatchFilesToCloudinary(
  files: File[],
  resourceType: 'image' | 'video',
  onProgress?: (overallPercent: number, statusText: string) => void
): Promise<string[]> {
  const uploadedUrls: string[] = [];
  const totalFiles = files.length;

  for (let i = 0; i < totalFiles; i++) {
    const file = files[i];
    const fileNum = i + 1;

    try {
      const url = await uploadFileToCloudinary(file, resourceType, (filePercent) => {
        if (onProgress) {
          const overall = Math.round(((i + filePercent / 100) / totalFiles) * 100);
          onProgress(
            overall,
            `Uploading ${resourceType} ${fileNum} of ${totalFiles}: ${file.name} (${filePercent}%)`
          );
        }
      });
      uploadedUrls.push(url);
    } catch (err: any) {
      console.error(`Failed to upload ${file.name}:`, err);
      throw new Error(`Failed uploading ${resourceType} "${file.name}": ${err.message || 'Upload error'}`);
    }
  }

  return uploadedUrls;
}
