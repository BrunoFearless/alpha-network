export interface ExtractedVideoMetadata {
  title?: string;
  description?: string;
  category?: string;
  tags?: string;
  duration?: number;
  width?: number;
  height?: number;
  format?: 'horizontal' | 'vertical';
  thumbnailFile?: File;
  thumbnailSource?: 'embedded' | 'frame';
  source: 'tags' | 'filename' | 'none';
}

function readAscii(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end && i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function cleanText(val?: string | null): string | undefined {
  if (!val) return undefined;
  const trimmed = val.replace(/\0/g, '').trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function makeImageFile(imageBytes: Uint8Array, mime: string, baseName = 'thumbnail'): File | undefined {
  if (!imageBytes || imageBytes.length < 32) return undefined;
  let safeMime = (mime || '').toLowerCase().trim();
  if (safeMime !== 'image/png' && safeMime !== 'image/jpeg' && safeMime !== 'image/webp') {
    if (imageBytes[0] === 0x89 && imageBytes[1] === 0x50) safeMime = 'image/png';
    else if (imageBytes[0] === 0xff && imageBytes[1] === 0xd8) safeMime = 'image/jpeg';
    else if (imageBytes[0] === 0x52 && imageBytes[1] === 0x49) safeMime = 'image/webp';
    else safeMime = 'image/jpeg';
  }
  const ext = safeMime.includes('png') ? 'png' : safeMime.includes('webp') ? 'webp' : 'jpg';
  const copy = new Uint8Array(imageBytes.byteLength);
  copy.set(imageBytes);
  return new File([copy.buffer], `${baseName}.${ext}`, { type: safeMime });
}

function parseMp4VideoAtoms(
  bytes: Uint8Array,
  view: DataView,
  start: number,
  end: number,
  result: Partial<ExtractedVideoMetadata>,
  utf8: TextDecoder
) {
  let offset = start;
  while (offset + 8 <= end) {
    let size = view.getUint32(offset, false);
    const type = readAscii(bytes, offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1 && offset + 16 <= end) {
      const high = view.getUint32(offset + 8, false);
      const low = view.getUint32(offset + 12, false);
      size = high * 0x100000000 + low;
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    const atomEnd = Math.min(offset + size, end);
    const bodyStart = offset + headerSize;
    if (size < headerSize || bodyStart > atomEnd) break;

    if (type === 'moov' || type === 'udta' || type === 'ilst') {
      parseMp4VideoAtoms(bytes, view, bodyStart, atomEnd, result, utf8);
    } else if (type === 'meta') {
      parseMp4VideoAtoms(bytes, view, bodyStart + 4, atomEnd, result, utf8);
    } else if (
      type === '\xa9nam' ||
      type === '\xa9des' ||
      type === 'desc' ||
      type === 'ldes' ||
      type === '\xa9cmt' ||
      type === '\xa9gen' ||
      type === '\xa9key' ||
      type === 'keyw' ||
      type === 'covr'
    ) {
      let p = bodyStart;
      while (p + 16 <= atomEnd) {
        const dSize = view.getUint32(p, false);
        const dType = readAscii(bytes, p + 4, p + 8);
        const dEnd = Math.min(p + dSize, atomEnd);
        if (dSize < 16) break;
        if (dType === 'data') {
          const dataFlags = view.getUint32(p + 8, false);
          const payload = bytes.subarray(p + 16, dEnd);
          if (type === 'covr' && !result.thumbnailFile) {
            const mime = dataFlags === 14 ? 'image/png' : 'image/jpeg';
            const cover = makeImageFile(payload, mime, 'poster');
            if (cover) {
              result.thumbnailFile = cover;
              result.thumbnailSource = 'embedded';
            }
          } else {
            const text = cleanText(utf8.decode(payload));
            if (text) {
              if (type === '\xa9nam' && !result.title) result.title = text;
              else if ((type === '\xa9des' || type === 'desc' || type === 'ldes') && !result.description) result.description = text;
              else if (type === '\xa9cmt' && !result.description) result.description = text;
              else if (type === '\xa9gen' && !result.category) result.category = text;
              else if ((type === '\xa9key' || type === 'keyw') && !result.tags) result.tags = text;
            }
          }
          break;
        }
        p = dEnd;
      }
    }

    offset = atomEnd;
  }
}

function parseFilenameTitle(fileName: string): string | undefined {
  let base = fileName.replace(/\.[^.]+$/, '');
  base = base.replace(/[_.]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Clean common scene/resolution noise at the end
  base = base.replace(/\s*\b(2160p|4k|1080p|720p|480p|x264|x265|hevc|h264|hdr|webrip|bluray)\b.*/i, '').trim();
  return cleanText(base);
}

export function matchKnownCategory(extracted: string | undefined, categories: string[]): string | undefined {
  if (!extracted) return undefined;
  const lower = extracted.toLowerCase();
  const exact = categories.find((c) => c.toLowerCase().includes(lower));
  if (exact) return exact;
  if (/music|música|clip|mv/.test(lower)) return categories.find((c) => /música|music/i.test(c));
  if (/game|gaming|jogo/.test(lower)) return categories.find((c) => /gam/i.test(c));
  if (/tech|tecnologia|dev|code/.test(lower)) return categories.find((c) => /tech|tecnologia/i.test(c));
  if (/anime|animação|cartoon/.test(lower)) return categories.find((c) => /anime|anima/i.test(c));
  if (/film|movie|cinema|serie|série|trailer/.test(lower)) return categories.find((c) => /cinema|série/i.test(c));
  if (/doc|educa|tutorial|curso/.test(lower)) return categories.find((c) => /educa|doc/i.test(c));
  if (/sport|esporte|desporto/.test(lower)) return categories.find((c) => /sport|esport|desport/i.test(c));
  return undefined;
}

function probeVideoAndCaptureFrame(
  file: File,
  shouldCaptureFrame: boolean
): Promise<{
  duration?: number;
  width?: number;
  height?: number;
  frameFile?: File;
}> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let settled = false;
      const finish = (data: { duration?: number; width?: number; height?: number; frameFile?: File }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
        resolve(data);
      };

      const timer = setTimeout(() => finish({}), 5000);

      video.onerror = () => finish({});

      video.onloadedmetadata = () => {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : undefined;
        const width = video.videoWidth || undefined;
        const height = video.videoHeight || undefined;

        if (!shouldCaptureFrame || !width || !height) {
          finish({ duration, width, height });
          return;
        }

        const seekTime = duration ? Math.min(Math.max(duration * 0.15, 0.5), 5) : 0.5;
        video.currentTime = seekTime;

        video.onseeked = () => {
          try {
            const maxDim = 960;
            const scale = Math.min(1, maxDim / Math.max(width, height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              finish({ duration, width, height });
              return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  finish({ duration, width, height });
                  return;
                }
                const frameFile = new File([blob], 'thumbnail.jpg', { type: 'image/jpeg' });
                finish({ duration, width, height, frameFile });
              },
              'image/jpeg',
              0.85
            );
          } catch {
            finish({ duration, width, height });
          }
        };
      };

      video.src = url;
    } catch {
      resolve({});
    }
  });
}

export async function extractVideoMetadata(file: File): Promise<ExtractedVideoMetadata> {
  const result: Partial<ExtractedVideoMetadata> = {};

  // Try parsing MP4/MOV/M4V container tags directly (read up to first 6MB for fast header scan, or full if smaller)
  try {
    const ext = file.name.toLowerCase();
    const looksMp4 = /\.(mp4|m4v|mov|3gp)$/i.test(ext) || file.type.includes('mp4') || file.type.includes('quicktime');
    if (looksMp4 && file.size <= 150 * 1024 * 1024) {
      // Only read full file for moderate videos; for larger files inspect first 2MB (covers faststart MP4s)
      const slice = file.size <= 30 * 1024 * 1024 ? file : file.slice(0, 2 * 1024 * 1024);
      const buffer = await slice.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const view = new DataView(buffer);
      if (bytes.length >= 12 && readAscii(bytes, 4, 8) === 'ftyp') {
        parseMp4VideoAtoms(bytes, view, 0, bytes.length, result, new TextDecoder('utf-8'));
      }
    }
  } catch {
    // Continue to video probing + filename fallback
  }

  const hasTags = Boolean(result.title || result.description || result.category || result.tags || result.thumbnailFile);

  if (!result.title) {
    result.title = parseFilenameTitle(file.name);
  }

  const probed = await probeVideoAndCaptureFrame(file, !result.thumbnailFile);
  if (probed.duration) result.duration = probed.duration;
  if (probed.width) result.width = probed.width;
  if (probed.height) result.height = probed.height;
  if (probed.width && probed.height) {
    result.format = probed.height > probed.width ? 'vertical' : 'horizontal';
  }
  if (!result.thumbnailFile && probed.frameFile) {
    result.thumbnailFile = probed.frameFile;
    result.thumbnailSource = 'frame';
  }

  return {
    ...result,
    source: hasTags ? 'tags' : result.title ? 'filename' : 'none',
  };
}
