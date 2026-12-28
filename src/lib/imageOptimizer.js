/**
 * Client-side image optimization using browser Canvas API.
 * Generates a resized WebP main image (max 1600px) and optional thumbnail variant (max 640px)
 * prior to uploading to Supabase Storage. Falls back safely if browser cannot decode/encode.
 */

function canvasToWebP(canvas, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), 'image/webp', quality);
  });
}

async function renderResized(bitmap, maxWidth, quality) {
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvasToWebP(canvas, quality);
}

export async function optimizeImageForUpload(file, { generateThumb = false } = {}) {
  const extMap = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  };

  const fallbackExt = extMap[file.type] || 'jpg';

  if (typeof window === 'undefined' || typeof createImageBitmap !== 'function') {
    return {
      mainBlob: file,
      mainContentType: file.type,
      mainExt: fallbackExt,
      thumbBlob: null,
    };
  }

  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file);
    const mainWebp = await renderResized(bitmap, 1600, 0.82);
    const thumbWebp =
      generateThumb && bitmap.width > 640 ? await renderResized(bitmap, 640, 0.78) : null;

    if (mainWebp && mainWebp.size > 0 && mainWebp.size < file.size * 1.15) {
      return {
        mainBlob: mainWebp,
        mainContentType: 'image/webp',
        mainExt: 'webp',
        thumbBlob: thumbWebp && thumbWebp.size > 0 ? thumbWebp : null,
      };
    }

    return {
      mainBlob: file,
      mainContentType: file.type,
      mainExt: fallbackExt,
      thumbBlob: thumbWebp && thumbWebp.size > 0 ? thumbWebp : null,
    };
  } catch {
    return {
      mainBlob: file,
      mainContentType: file.type,
      mainExt: fallbackExt,
      thumbBlob: null,
    };
  } finally {
    bitmap?.close?.();
  }
}
