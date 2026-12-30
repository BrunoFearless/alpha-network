const DB_NAME = 'alpha_ambient_db';
const STORE_NAME = 'media';
const DB_VERSION = 1;

export type AmbientMediaKey = 'wallpaper' | 'foreground';

export function getAmbientStorageKey(userId?: string | null): string {
  return userId ? `alpha_ambient_${userId}` : 'alpha_ambient_guest';
}

function getScopedMediaKey(key: AmbientMediaKey, userId?: string | null): string {
  return userId ? `${userId}:${key}` : `guest:${key}`;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAmbientMedia(
  key: AmbientMediaKey,
  file: Blob,
  mimeType?: string,
  userId?: string | null
): Promise<void> {
  try {
    const db = await openDB();
    const scopedKey = getScopedMediaKey(key, userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(
        { blob: file, type: mimeType || file.type || 'image/png', updatedAt: Date.now() },
        scopedKey
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.warn('Falha ao guardar mídia ambiente:', err);
  }
}

export async function loadAmbientMedia(
  key: AmbientMediaKey,
  userId?: string | null
): Promise<{ url: string; type: string } | null> {
  try {
    const db = await openDB();
    const scopedKey = getScopedMediaKey(key, userId);
    const record = await new Promise<{ blob: Blob; type?: string } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(scopedKey);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record || !record.blob) return null;
    return {
      url: URL.createObjectURL(record.blob),
      type: record.type || record.blob.type || 'image/png',
    };
  } catch {
    return null;
  }
}

export async function deleteAmbientMedia(
  key: AmbientMediaKey,
  userId?: string | null
): Promise<void> {
  try {
    const db = await openDB();
    const scopedKey = getScopedMediaKey(key, userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(scopedKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function serializeAmbientSettings<T extends Record<string, any>>(settings: T): T {
  const copy = { ...settings } as Record<string, any>;
  if (typeof copy.wallpaperUrl === 'string' && copy.wallpaperUrl.startsWith('blob:')) {
    delete copy.wallpaperUrl;
  }
  if (typeof copy.foregroundUrl === 'string' && copy.foregroundUrl.startsWith('blob:')) {
    delete copy.foregroundUrl;
  }
  return copy as T;
}
