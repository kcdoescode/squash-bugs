export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

export const DEMO_VIDEO_URL = (import.meta.env.VITE_DEMO_VIDEO_URL || '').trim();

export const getEmbedVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const pathParts = parsed.pathname.split('/').filter(Boolean);

    if (hostname === 'youtu.be' && pathParts[0]) {
      return `https://www.youtube.com/embed/${pathParts[0]}`;
    }

    if (hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        const videoId = parsed.searchParams.get('v');
        return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
      }
      if ((pathParts[0] === 'embed' || pathParts[0] === 'shorts') && pathParts[1]) {
        return `https://www.youtube.com/embed/${pathParts[1]}`;
      }
    }

    if (hostname === 'loom.com') {
      if ((pathParts[0] === 'share' || pathParts[0] === 'embed') && pathParts[1]) {
        return `https://www.loom.com/embed/${pathParts[1]}`;
      }
    }

    return null;
  } catch {
    return null;
  }
};

export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
};

export const startDemoSession = async () => {
  const response = await fetch(`${API_BASE_URL}/api/auth/demo`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || 'Failed to launch live demo.');
  }

  localStorage.setItem('token', data.token);
  localStorage.setItem('user', JSON.stringify({ ...data, isDemo: true }));
  return data;
};
