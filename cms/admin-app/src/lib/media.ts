export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'video/mp4'];
export const ACCEPT_ATTRIBUTE = '.jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,' + ACCEPTED_TYPES.join(',');

/** Local servers accept 20 MB; STRATO's PHP limits keep online uploads under 4 MB. */
export function uploadLimitBytes(hostname = location.hostname): number {
  return (hostname === 'localhost' || hostname === '127.0.0.1' ? 20 : 4) * 1024 * 1024;
}

const unreadable = () => new Error('Das MP4-Video konnte nicht gelesen werden.');

/** Width / height of a loaded image or video element. */
export function mediaDimensions(preview: HTMLImageElement | HTMLVideoElement): Promise<number> {
  if (!(preview instanceof HTMLVideoElement)) return preview.decode().then(() => preview.naturalWidth / preview.naturalHeight || 1);
  if (preview.error) return Promise.reject(unreadable());
  if (preview.readyState >= 1) return Promise.resolve(preview.videoWidth / preview.videoHeight || 1);
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      preview.removeEventListener('loadedmetadata', loaded);
      preview.removeEventListener('error', failed);
    };
    const loaded = () => { cleanup(); resolve(preview.videoWidth / preview.videoHeight || 1); };
    const failed = () => { cleanup(); reject(unreadable()); };
    const timer = setTimeout(failed, 15000);
    preview.addEventListener('loadedmetadata', loaded, { once: true });
    preview.addEventListener('error', failed, { once: true });
  });
}

/** Aspect ratio of a file that has no element on screen. */
export async function fileDimensions(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
  const preview = document.createElement(file.type === 'video/mp4' ? 'video' : 'img');
  if (preview instanceof HTMLVideoElement) { preview.preload = 'metadata'; preview.muted = true; }
  preview.src = url;
  try { return await mediaDimensions(preview); }
  finally {
    if (preview instanceof HTMLVideoElement) { preview.pause(); preview.removeAttribute('src'); preview.load(); }
    URL.revokeObjectURL(url);
  }
}
