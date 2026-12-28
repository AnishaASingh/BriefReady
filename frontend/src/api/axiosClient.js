import axios from 'axios';

export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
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
  const fieldErrors = Array.isArray(data?.errors) ? data.errors : [];
  return {
    status: error.response?.status ?? null,
    message:
      data?.detail ||
      data?.message ||
      (error.code === 'ERR_NETWORK'
        ? `Cannot reach BriefReady API at ${API_CONFIG.baseURL}. Ensure FastAPI is running.`
        : error.message) ||
      'Unexpected API error.',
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
