import axios from 'axios';
import axiosClient, { API_CONFIG } from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

/**
 * Separate Axios client for unauthenticated public client review routes
 * so no freelancer Authorization header or refresh flow is ever triggered.
 */
const publicAxios = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

function normalizePublicError(error) {
  return {
    status: error.response?.status ?? null,
    message:
      error.response?.data?.detail ||
      (error.code === 'ERR_NETWORK'
        ? 'Unable to connect to BriefReady right now. Please try again.'
        : error.message) ||
      'Unexpected error.',
  };
}

export const clientReviewService = {
  // === Authenticated freelancer endpoints ===
  async generate(projectId, payload = {}) {
    const res = await axiosClient.post(ENDPOINTS.DECISIONS.GENERATE(projectId), payload);
    return res.data;
  },

  async list(projectId) {
    const res = await axiosClient.get(ENDPOINTS.DECISIONS.LIST(projectId));
    return res.data;
  },

  async getDetail(projectId, reviewId) {
    const res = await axiosClient.get(ENDPOINTS.DECISIONS.DETAIL(projectId, reviewId));
    return res.data;
  },

  async update(projectId, reviewId, payload) {
    const res = await axiosClient.patch(ENDPOINTS.DECISIONS.UPDATE(projectId, reviewId), payload);
    return res.data;
  },

  async publish(projectId, reviewId, expiresInDays = 14) {
    const res = await axiosClient.post(ENDPOINTS.DECISIONS.PUBLISH(projectId, reviewId), {
      expires_in_days: expiresInDays,
    });
    return res.data;
  },

  async revoke(projectId, reviewId) {
    const res = await axiosClient.post(ENDPOINTS.DECISIONS.REVOKE(projectId, reviewId));
    return res.data;
  },

  async regenerateLink(projectId, reviewId, expiresInDays = 14) {
    const res = await axiosClient.post(ENDPOINTS.DECISIONS.REGENERATE_LINK(projectId, reviewId), {
      expires_in_days: expiresInDays,
    });
    return res.data;
  },

  // === Public token-authorized client endpoints (no JWT required) ===
  async getPublic(token) {
    try {
      const res = await publicAxios.get(ENDPOINTS.DECISIONS.PUBLIC_GET(token));
      return res.data;
    } catch (err) {
      throw normalizePublicError(err);
    }
  },

  async savePublicResponses(token, responses) {
    try {
      const res = await publicAxios.put(ENDPOINTS.DECISIONS.PUBLIC_SAVE(token), { responses });
      return res.data;
    } catch (err) {
      throw normalizePublicError(err);
    }
  },

  async submitPublicReview(token, responses = []) {
    try {
      const res = await publicAxios.post(ENDPOINTS.DECISIONS.PUBLIC_SUBMIT(token), { responses });
      return res.data;
    } catch (err) {
      throw normalizePublicError(err);
    }
  },
};
