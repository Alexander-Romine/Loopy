import type { LofiTrack } from '../types/lofi';

const DB_NAME = 'loopy_audio_cache';
const STORE_NAME = 'audio';

export function getAudioCacheKey(
  track: Pick<LofiTrack, 'id' | 'youtubeId' | 'source'>
): string {
  if (track.source !== 'local' && track.youtubeId) {
    return `yt-${track.youtubeId}`;
  }
  return track.id;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function getAudioBlob(id: string): Promise<Blob | null> {
  const db = await openDb();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteAudioBlob(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function hasAudioBlob(id: string): Promise<boolean> {
  const db = await openDb();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).count(id);
      req.onsuccess = () => resolve(req.result > 0);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function fetchAndCacheYouTubeAudio(
  proxyBaseUrl: string,
  youtubeId: string,
  signal?: AbortSignal
): Promise<{ title?: string; artist?: string; sizeBytes: number }> {
  const base = proxyBaseUrl.trim().replace(/\/+$/, '');
  if (!base) {
    throw new Error('Proxy URL is not configured.');
  }

  const res = await fetch(`${base}/api/audio?id=${encodeURIComponent(youtubeId)}`, {
    signal,
  });

  if (!res.ok) {
    let msg = `Proxy error (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) msg = String(data.error);
    } catch {
      // keep default message
    }
    throw new Error(msg);
  }

  const titleHeader = res.headers.get('X-Track-Title');
  const artistHeader = res.headers.get('X-Track-Artist');
  const blob = await res.blob();
  if (!blob.size) {
    throw new Error('Empty audio response from proxy.');
  }

  await saveAudioBlob(`yt-${youtubeId}`, blob);

  return {
    title: titleHeader ? decodeURIComponent(titleHeader) : undefined,
    artist: artistHeader ? decodeURIComponent(artistHeader) : undefined,
    sizeBytes: blob.size,
  };
}
