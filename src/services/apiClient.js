/**
 * Centralized Axios API Client
 *
 * - Attaches Bearer access token to every request via request interceptor
 * - Detects 401 responses and silently refreshes via /auth/refresh
 * - Retries the original request once with the new token
 * - Logs out (clears keychain) if refresh itself fails
 * - Prevents infinite retry loops with a flag
 */
import axios from 'axios';
import Constants from 'expo-constants';
import {
  getAccessToken,
  getRefreshToken,
  updateAccessToken,
  clearTokens,
} from './tokenStorage';

// ─── Base URL resolution ────────────────────────────────────
function getBaseUrl() {
  const debuggerHost =
    Constants.expoConfig?.hostUri ?? Constants.manifest?.debuggerHost;
  const host = debuggerHost?.split(':')[0];
  if (!host) return 'http://localhost:5000';
  return `http://${host}:5000`;
}

// ─── Create Axios instance ──────────────────────────────────
const apiClient = axios.create({
  baseURL: `${getBaseUrl()}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Flag to prevent infinite refresh loops ─────────────────
let isRefreshing = false;
let failedQueue = []; // queued requests waiting for refresh

function processQueue(error, token = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  failedQueue = [];
}

// ─── Request Interceptor ────────────────────────────────────
// Fetches the access token from secure storage and attaches it
apiClient.interceptors.request.use(
  async (config) => {
    // Skip auth header for public endpoints
    const publicPaths = [
      '/auth/login',
      '/auth/register',
      '/auth/check-username',
      '/auth/logout',
      '/auth/forgot-password',
      '/auth/verify-otp',
      '/auth/reset-password',
      '/auth/refresh',
    ];
    const isPublic = publicPaths.some((p) => config.url?.includes(p));
    if (isPublic) return config;

    const accessToken = await getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response Interceptor ───────────────────────────────────
// Catches 401s, attempts silent token refresh, and retries
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Only handle 401 and only retry once
    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // If a refresh is already in progress, queue this request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newToken) => {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new Error('No refresh token');

      // Call the refresh endpoint
      const { data } = await axios.post(
        `${getBaseUrl()}/api/auth/refresh`,
        { refreshToken }
      );

      const newAccessToken = data.accessToken;
      await updateAccessToken(newAccessToken);

      // Retry all queued requests
      processQueue(null, newAccessToken);

      // Retry the original request
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      // Refresh failed — clear tokens and force logout
      processQueue(refreshError, null);
      await clearTokens();

      // Redirect to Login screen
      const { resetToLogin } = await import('./navigationRef');
      resetToLogin();

      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
