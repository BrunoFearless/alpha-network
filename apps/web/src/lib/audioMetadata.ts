export interface ExtractedAudioMetadata {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  year?: string;
  lyrics?: string;
  coverFile?: File;
  duration?: number;
  source: 'tags' | 'filename' | 'none';
}

const ID3V1_GENRES: Record<number, string> = {
  0: 'Blues', 1: 'Classic Rock', 2: 'Country', 3: 'Dance', 4: 'Disco', 5: 'Funk',
  6: 'Grunge', 7: 'Hip-Hop', 8: 'Jazz', 9: 'Metal', 10: 'New Age', 11: 'Oldies',
  12: 'Other', 13: 'Pop', 14: 'R&B', 15: 'Rap', 16: 'Reggae', 17: 'Rock',
  18: 'Techno', 19: 'Industrial', 20: 'Alternative', 21: 'Ska', 22: 'Death Metal',
  23: 'Pranks', 24: 'Soundtrack', 25: 'Euro-Techno', 26: 'Ambient', 27: 'Trip-Hop',
  28: 'Vocal', 29: 'Jazz+Funk', 30: 'Fusion', 31: 'Trance', 32: 'Classical',
  33: 'Instrumental', 34: 'Acid', 35: 'House', 36: 'Game', 37: 'Sound Clip',
  38: 'Gospel', 39: 'Noise', 40: 'Alt Rock', 41: 'Bass', 42: 'Soul', 43: 'Punk',
  44: 'Space', 45: 'Meditative', 46: 'Instrumental Pop', 47: 'Instrumental Rock',
  48: 'Ethnic', 49: 'Gothic', 50: 'Darkwave', 51: 'Techno-Industrial', 52: 'Electronic',
  53: 'Pop-Folk', 54: 'Eurodance', 55: 'Dream', 56: 'Southern Rock', 57: 'Comedy',
  58: 'Cult', 59: 'Gangsta', 60: 'Top 40', 61: 'Christian Rap', 62: 'Pop/Funk',
  63: 'Jungle', 64: 'Native American', 65: 'Cabaret', 66: 'New Wave', 67: 'Psychedelic',
  68: 'Rave', 69: 'Showtunes', 70: 'Trailer', 71: 'Lo-Fi', 72: 'Tribal', 73: 'Acid Punk',
  74: 'Acid Jazz', 75: 'Polka', 76: 'Retro', 77: 'Musical', 78: 'Rock & Roll',
  79: 'Hard Rock', 80: 'Folk', 81: 'Folk-Rock', 82: 'National Folk', 83: 'Swing',
  84: 'Fast Fusion', 85: 'Bebop', 86: 'Latin', 87: 'Revival', 88: 'Celtic',
  89: 'Bluegrass', 90: 'Avantgarde', 91: 'Gothic Rock', 92: 'Progressive Rock',
  93: 'Psychedelic Rock', 94: 'Symphonic Rock', 95: 'Slow Rock', 96: 'Big Band',
  97: 'Chorus', 98: 'Easy Listening', 99: 'Acoustic', 100: 'Humour', 101: 'Speech',
  102: 'Chanson', 103: 'Opera', 104: 'Chamber Music', 105: 'Sonata', 106: 'Symphony',
  107: 'Booty Bass', 108: 'Primus', 109: 'Porn Groove', 110: 'Satire', 111: 'Slow Jam',
  112: 'Club', 113: 'Tango', 114: 'Samba', 115: 'Folklore', 116: 'Ballad',
  117: 'Power Ballad', 118: 'Rhythmic Soul', 119: 'Freestyle', 120: 'Duet',
  121: 'Punk Rock', 122: 'Drum Solo', 123: 'A cappella', 124: 'Euro-House',
  125: 'Dance Hall', 126: 'Goa', 127: 'Drum & Bass', 128: 'Club-House', 129: 'Hardcore',
  130: 'Terror', 131: 'Indie', 132: 'BritPop', 133: 'Negerpunk', 134: 'Polsk Punk',
  135: 'Beat', 136: 'Christian Gangsta', 137: 'Heavy Metal', 138: 'Black Metal',
  139: 'Crossover', 140: 'Contemporary Christian', 141: 'Christian Rock',
  142: 'Merengue', 143: 'Salsa', 144: 'Thrash Metal', 145: 'Anime', 146: 'JPop',
  147: 'Synthpop',
};

function readSynchsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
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

function normalizeGenre(raw?: string): string | undefined {
  const cleaned = cleanText(raw);
  if (!cleaned) return undefined;
  const match = cleaned.match(/^\((\d+)\)(.*)$/);
  if (match) {
    const label = match[2].trim();
    if (label) return label;
    const idx = parseInt(match[1], 10);
    return ID3V1_GENRES[idx] || undefined;
  }
  return cleaned;
}

function decodeTextWithEncoding(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 1) {
      // UTF-16 with BOM
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      }
      return new TextDecoder('utf-16le').decode(bytes);
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(bytes);
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(bytes);
    }
    return new TextDecoder('iso-8859-1').decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

function findNullTerminator(bytes: Uint8Array, start: number, encoding: number): { end: number; next: number } {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return { end: i, next: i + 2 };
    }
    return { end: bytes.length, next: bytes.length };
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return { end: i, next: i + 1 };
  }
  return { end: bytes.length, next: bytes.length };
}

function makeCoverFile(imageBytes: Uint8Array, mime: string, baseName = 'cover'): File | undefined {
  if (!imageBytes || imageBytes.length < 32) return undefined;
  let safeMime = (mime || '').toLowerCase().trim();
  if (!safeMime || safeMime === 'jpg' || safeMime === 'image/jpg') safeMime = 'image/jpeg';
  else if (safeMime === 'png') safeMime = 'image/png';
  else if (safeMime === 'webp') safeMime = 'image/webp';
  else if (!safeMime.startsWith('image/')) {
    // Detect magic bytes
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

function parseID3v2(buffer: ArrayBuffer): Partial<ExtractedAudioMetadata> {
  const result: Partial<ExtractedAudioMetadata> = {};
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  if (bytes.length < 10 || readAscii(bytes, 0, 3) !== 'ID3') return result;

  const majorVersion = view.getUint8(3);
  const flags = view.getUint8(5);
  const tagSize = readSynchsafe(view, 6);
  const tagEnd = Math.min(10 + tagSize, bytes.length);

  let offset = 10;
  // Skip extended header if present
  if ((flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    const extSize = majorVersion === 4 ? readSynchsafe(view, offset) : view.getUint32(offset);
    offset += majorVersion === 4 ? extSize : extSize + 4;
  }

  const isV22 = majorVersion === 2;
  const headerLen = isV22 ? 6 : 10;

  while (offset + headerLen <= tagEnd) {
    let frameId: string;
    let frameSize: number;

    if (isV22) {
      frameId = readAscii(bytes, offset, offset + 3);
      if (bytes[offset] === 0 || !/^[A-Z0-9]{3}$/.test(frameId)) break;
      frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
    } else {
      frameId = readAscii(bytes, offset, offset + 4);
      if (bytes[offset] === 0 || !/^[A-Z0-9]{4}$/.test(frameId)) break;
      frameSize = majorVersion === 4 ? readSynchsafe(view, offset + 4) : view.getUint32(offset + 4);
    }

    const dataStart = offset + headerLen;
    const dataEnd = dataStart + frameSize;
    if (frameSize <= 0 || dataEnd > bytes.length) break;

    const frame = bytes.subarray(dataStart, dataEnd);
    const encoding = frame[0];

    if (frameId === 'TIT2' || frameId === 'TT2') {
      result.title = cleanText(decodeTextWithEncoding(frame.subarray(1), encoding)) ?? result.title;
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      result.artist = cleanText(decodeTextWithEncoding(frame.subarray(1), encoding)) ?? result.artist;
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      result.album = cleanText(decodeTextWithEncoding(frame.subarray(1), encoding)) ?? result.album;
    } else if (frameId === 'TCON' || frameId === 'TCO') {
      result.genre = normalizeGenre(decodeTextWithEncoding(frame.subarray(1), encoding)) ?? result.genre;
    } else if (frameId === 'TYER' || frameId === 'TDRC' || frameId === 'TYE') {
      const yr = cleanText(decodeTextWithEncoding(frame.subarray(1), encoding));
      if (yr) result.year = yr.slice(0, 4);
    } else if ((frameId === 'USLT' || frameId === 'ULT') && !result.lyrics && frame.length > 5) {
      const desc = findNullTerminator(frame, 4, encoding);
      result.lyrics = cleanText(decodeTextWithEncoding(frame.subarray(desc.next), encoding));
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !result.coverFile && frame.length > 6) {
      let mime = 'image/jpeg';
      let pos = 1;
      if (isV22) {
        mime = readAscii(frame, pos, pos + 3);
        pos += 3;
      } else {
        const mimeEnd = findNullTerminator(frame, pos, 0);
        mime = readAscii(frame, pos, mimeEnd.end);
        pos = mimeEnd.next;
      }
      // Skip picture type byte
      pos += 1;
      // Skip description
      const descEnd = findNullTerminator(frame, pos, encoding);
      pos = descEnd.next;
      if (pos < frame.length) {
        result.coverFile = makeCoverFile(frame.subarray(pos), mime);
      }
    }

    offset = dataEnd;
  }

  return result;
}

function parseID3v1(buffer: ArrayBuffer): Partial<ExtractedAudioMetadata> {
  if (buffer.byteLength < 128) return {};
  const bytes = new Uint8Array(buffer, buffer.byteLength - 128, 128);
  if (readAscii(bytes, 0, 3) !== 'TAG') return {};
  const dec = new TextDecoder('iso-8859-1');
  const genreByte = bytes[127];
  return {
    title: cleanText(dec.decode(bytes.subarray(3, 33))),
    artist: cleanText(dec.decode(bytes.subarray(33, 63))),
    album: cleanText(dec.decode(bytes.subarray(63, 93))),
    year: cleanText(dec.decode(bytes.subarray(93, 97))),
    genre: ID3V1_GENRES[genreByte],
  };
}

function parseFlac(buffer: ArrayBuffer): Partial<ExtractedAudioMetadata> {
  const result: Partial<ExtractedAudioMetadata> = {};
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 8 || readAscii(bytes, 0, 4) !== 'fLaC') return result;

  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const length = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    const start = offset + 4;
    const end = start + length;
    if (end > bytes.length) break;

    if (blockType === 4) {
      // VORBIS_COMMENT
      let p = start;
      const vendorLen = view.getUint32(p, true);
      p += 4 + vendorLen;
      if (p + 4 <= end) {
        const count = view.getUint32(p, true);
        p += 4;
        const utf8 = new TextDecoder('utf-8');
        for (let i = 0; i < count && p + 4 <= end; i++) {
          const len = view.getUint32(p, true);
          p += 4;
          if (p + len > end) break;
          const entry = utf8.decode(bytes.subarray(p, p + len));
          p += len;
          const eq = entry.indexOf('=');
          if (eq === -1) continue;
          const key = entry.slice(0, eq).toUpperCase();
          const val = cleanText(entry.slice(eq + 1));
          if (!val) continue;
          if (key === 'TITLE' && !result.title) result.title = val;
          else if ((key === 'ARTIST' || key === 'ALBUMARTIST') && !result.artist) result.artist = val;
          else if (key === 'ALBUM' && !result.album) result.album = val;
          else if (key === 'GENRE' && !result.genre) result.genre = val;
          else if ((key === 'DATE' || key === 'YEAR') && !result.year) result.year = val.slice(0, 4);
          else if (key === 'LYRICS' && !result.lyrics) result.lyrics = val;
        }
      }
    } else if (blockType === 6 && !result.coverFile) {
      // PICTURE
      let p = start + 4; // skip pic type
      if (p + 4 <= end) {
        const mimeLen = view.getUint32(p, false);
        p += 4;
        const mime = readAscii(bytes, p, p + mimeLen);
        p += mimeLen;
        const descLen = view.getUint32(p, false);
        p += 4 + descLen + 16; // skip desc + width/height/depth/colors
        if (p + 4 <= end) {
          const dataLen = view.getUint32(p, false);
          p += 4;
          if (p + dataLen <= end) {
            result.coverFile = makeCoverFile(bytes.subarray(p, p + dataLen), mime);
          }
        }
      }
    }

    offset = end;
    if (isLast) break;
  }

  return result;
}

function parseMp4Atoms(
  bytes: Uint8Array,
  view: DataView,
  start: number,
  end: number,
  result: Partial<ExtractedAudioMetadata>,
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
      parseMp4Atoms(bytes, view, bodyStart, atomEnd, result, utf8);
    } else if (type === 'meta') {
      parseMp4Atoms(bytes, view, bodyStart + 4, atomEnd, result, utf8);
    } else if (
      type === '\xa9nam' ||
      type === '\xa9ART' ||
      type === 'aART' ||
      type === '\xa9alb' ||
      type === '\xa9gen' ||
      type === '\xa9day' ||
      type === '\xa9lyr' ||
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
          if (type === 'covr' && !result.coverFile) {
            const mime = dataFlags === 14 ? 'image/png' : 'image/jpeg';
            result.coverFile = makeCoverFile(payload, mime);
          } else {
            const text = cleanText(utf8.decode(payload));
            if (text) {
              if (type === '\xa9nam' && !result.title) result.title = text;
              else if (type === '\xa9ART' && !result.artist) result.artist = text;
              else if (type === 'aART' && !result.artist) result.artist = text;
              else if (type === '\xa9alb' && !result.album) result.album = text;
              else if (type === '\xa9gen' && !result.genre) result.genre = text;
              else if (type === '\xa9day' && !result.year) result.year = text.slice(0, 4);
              else if (type === '\xa9lyr' && !result.lyrics) result.lyrics = text;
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

function parseMp4(buffer: ArrayBuffer): Partial<ExtractedAudioMetadata> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 12 || readAscii(bytes, 4, 8) !== 'ftyp') return {};
  const result: Partial<ExtractedAudioMetadata> = {};
  parseMp4Atoms(bytes, view, 0, bytes.length, result, new TextDecoder('utf-8'));
  return result;
}

function parseFilenameFallback(fileName: string): { title?: string; artist?: string } {
  let base = fileName.replace(/\.[^.]+$/, '');
  base = base.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  // Strip leading track numbers like "01 - " or "01. "
  base = base.replace(/^\d{1,3}\s*[-._)]\s*/, '').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0) {
    const artist = cleanText(base.slice(0, dashIdx));
    const title = cleanText(base.slice(dashIdx + 3));
    if (artist && title) return { artist, title };
  }
  return { title: cleanText(base) };
}

export function matchKnownGenre(extracted: string | undefined, knownGenres: string[]): string | undefined {
  if (!extracted) return undefined;
  const lower = extracted.toLowerCase();
  const exact = knownGenres.find((g) => g.toLowerCase() === lower);
  if (exact) return exact;
  const partial = knownGenres.find(
    (g) => lower.includes(g.toLowerCase()) || g.toLowerCase().includes(lower)
  );
  if (partial) return partial;
  if (lower.includes('rap') || lower.includes('trap')) {
    return knownGenres.find((g) => g.toLowerCase().includes('hip'));
  }
  if (lower.includes('rnb') || lower.includes('soul')) {
    return knownGenres.find((g) => g.toLowerCase().includes('r&b'));
  }
  if (lower.includes('electro') || lower.includes('house') || lower.includes('edm') || lower.includes('techno')) {
    return knownGenres.find((g) => g.toLowerCase().includes('electronic'));
  }
  if (lower.includes('lofi') || lower.includes('chill')) {
    return knownGenres.find((g) => g.toLowerCase().includes('lo-fi'));
  }
  if (lower.includes('afro')) {
    return knownGenres.find((g) => g.toLowerCase().includes('afro'));
  }
  return undefined;
}

function probeAudioDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const audio = new Audio();
      const cleanup = () => {
        audio.src = '';
        URL.revokeObjectURL(url);
      };
      const timer = setTimeout(() => {
        cleanup();
        resolve(undefined);
      }, 2500);
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        clearTimeout(timer);
        const dur = Number.isFinite(audio.duration) ? audio.duration : undefined;
        cleanup();
        resolve(dur);
      };
      audio.onerror = () => {
        clearTimeout(timer);
        cleanup();
        resolve(undefined);
      };
      audio.src = url;
    } catch {
      resolve(undefined);
    }
  });
}

export async function extractAudioMetadata(file: File): Promise<ExtractedAudioMetadata> {
  let meta: Partial<ExtractedAudioMetadata> = {};
  try {
    const buffer = await file.arrayBuffer();
    const head = readAscii(new Uint8Array(buffer, 0, Math.min(12, buffer.byteLength)), 0, Math.min(12, buffer.byteLength));

    if (head.startsWith('ID3')) {
      meta = parseID3v2(buffer);
    } else if (head.startsWith('fLaC')) {
      meta = parseFlac(buffer);
    } else if (head.slice(4, 8) === 'ftyp') {
      meta = parseMp4(buffer);
    }

    // Fallback to ID3v1 if still missing key text fields
    if (!meta.title || !meta.artist) {
      const v1 = parseID3v1(buffer);
      meta.title = meta.title || v1.title;
      meta.artist = meta.artist || v1.artist;
      meta.album = meta.album || v1.album;
      meta.genre = meta.genre || v1.genre;
      meta.year = meta.year || v1.year;
    }
  } catch {
    // Fallback to filename below
  }

  const hasTags = Boolean(meta.title || meta.artist || meta.album || meta.coverFile || meta.genre);

  if (!meta.title || !meta.artist) {
    const fromName = parseFilenameFallback(file.name);
    if (!meta.title && fromName.title) meta.title = fromName.title;
    if (!meta.artist && fromName.artist) meta.artist = fromName.artist;
  }

  const duration = await probeAudioDuration(file);

  return {
    ...meta,
    duration,
    source: hasTags ? 'tags' : meta.title || meta.artist ? 'filename' : 'none',
  };
}
