import { handleStaticApiRequest } from './staticFallbackApi';

let staticModeActive = false;

export async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  if (staticModeActive && path.startsWith('/api/')) {
    return handleStaticApiRequest<T>(path, options);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    if (path.startsWith('/api/')) {
      staticModeActive = true;
      return handleStaticApiRequest<T>(path, options);
    }
    throw err;
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJsonResponse = contentType.includes('application/json');

  // On static hosts (Netlify / GitHub Pages / Vercel static), /api/* either returns 404/405
  // or serves index.html (text/html with status 200). Automatically switch to pure TypeScript static engine.
  if (
    path.startsWith('/api/') &&
    !isJsonResponse &&
    (res.ok || res.status === 404 || res.status === 405)
  ) {
    staticModeActive = true;
    return handleStaticApiRequest<T>(path, options);
  }

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as T;
}

export async function apiExportCsv(
  type: 'artisans' | 'payments',
  token: string
): Promise<Blob> {
  if (staticModeActive) {
    const csv = await handleStaticApiRequest<string>(`/api/admin/export/${type}`, {
      method: 'GET',
      token,
    });
    return new Blob([csv], { type: 'text/csv;charset=utf-8' });
  }

  const res = await fetch(`/api/admin/export/${type}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/csv') && (res.ok || res.status === 404)) {
    staticModeActive = true;
    const csv = await handleStaticApiRequest<string>(`/api/admin/export/${type}`, {
      method: 'GET',
      token,
    });
    return new Blob([csv], { type: 'text/csv;charset=utf-8' });
  }
  if (!res.ok) throw new Error('Export failed');
  return res.blob();
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Format must be JPEG, PNG, or WebP.'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      reject(new Error('Image size must be 2 MB or less.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
