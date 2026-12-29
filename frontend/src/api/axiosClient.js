import axios from 'axios';

export function normalizeApiBaseUrl(rawUrl) {
  const cleaned = (rawUrl || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
  if (!cleaned) return 'http://127.0.0.1:8000/api';
  return /\/api$/i.test(cleaned) ? cleaned : `${cleaned}/api`;
}

export const API_CONFIG = {
  baseURL: normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  timeout: 15000,
};

/**
 * Short-lived JWT access token is stored strictly in memory (never localStorage).
 * Long-lived refresh sessions live in an HttpOnly cookie managed by FastAPI.
 */
let accessTokenMemory = null;
let unauthorizedHandler = null;
let refreshPromise = null;

export function setAccessToken(token) {
  accessTokenMemory = token || null;
}

export function getAccessToken() {
  return accessTokenMemory;
}

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

const axiosClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    if (accessTokenMemory) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${accessTokenMemory}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

function normalizeError(error) {
  const data = error.response?.data;
  const status = error.response?.status ?? null;
  const fieldErrors = Array.isArray(data?.errors) ? data.errors : [];
  let message = data?.detail || data?.message;
  if (!message) {
    if (error.code === 'ECONNABORTED') {
      message = 'Request timed out. Please check your connection and try again.';
    } else if (error.code === 'ERR_NETWORK' || !error.response) {
      message = `Cannot reach BriefReady API at ${API_CONFIG.baseURL}. Please check network connectivity and CORS configuration.`;
    } else if (status === 503) {
      message = 'Service temporarily unavailable. Please verify the backend database is connected and retry.';
    } else if (status >= 500) {
      message = 'A server error occurred while processing your request. Please try again.';
    } else {
      message = error.message || 'Unexpected API error.';
    }
  }
  return {
    status,
    message,
    errors: fieldErrors,
    isNetworkError: !error.response,
    raw: error,
  };
}

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const statusCode = error.response?.status;
    const url = originalRequest?.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/demo-login') ||
      url.includes('/auth/demo-info') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (statusCode === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_CONFIG.baseURL}/auth/refresh`, {}, { withCredentials: true })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshRes = await refreshPromise;
        const newToken = refreshRes.data?.access_token;
        if (newToken) {
          setAccessToken(newToken);
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axiosClient(originalRequest);
        }
      } catch (_refreshError) {
        setAccessToken(null);
        unauthorizedHandler?.();
      }
    }

    return Promise.reject(normalizeError(error));
  }
);

export default axiosClient;
