import axios from 'axios';
import axiosClient, { API_CONFIG } from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

const publicAxios = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

function normErr(err) {
  return {
    status: err.response?.status ?? null,
    message: err.response?.data?.detail || err.message || 'Unexpected error.',
  };
}

export const scopeChangeService = {
  async list(projectId) {
    const res = await axiosClient.get(ENDPOINTS.SCOPE_CHANGES.LIST(projectId));
    return res.data;
  },

  async create(projectId, payload) {
    const res = await axiosClient.post(ENDPOINTS.SCOPE_CHANGES.CREATE(projectId), payload);
    return res.data;
  },

  async getDetail(projectId, changeId) {
    const res = await axiosClient.get(ENDPOINTS.SCOPE_CHANGES.DETAIL(projectId, changeId));
    return res.data;
  },

  async analyze(projectId, changeId) {
    const res = await axiosClient.post(ENDPOINTS.SCOPE_CHANGES.ANALYZE(projectId, changeId));
    return res.data;
  },

  async updateItem(projectId, changeId, itemId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.SCOPE_CHANGES.UPDATE_ITEM(projectId, changeId, itemId),
      payload
    );
    return res.data;
  },

  async completeReview(projectId, changeId, note = null) {
    const res = await axiosClient.post(ENDPOINTS.SCOPE_CHANGES.REVIEW(projectId, changeId), { note });
    return res.data;
  },

  async saveEstimate(projectId, changeId, payload) {
    const res = await axiosClient.put(ENDPOINTS.SCOPE_CHANGES.ESTIMATE(projectId, changeId), payload);
    return res.data;
  },

  async publish(projectId, changeId, expiresInDays = 14) {
    const res = await axiosClient.post(ENDPOINTS.SCOPE_CHANGES.PUBLISH(projectId, changeId), {
      expires_in_days: expiresInDays,
    });
    return res.data;
  },

  async revoke(projectId, changeId) {
    const res = await axiosClient.post(ENDPOINTS.SCOPE_CHANGES.REVOKE(projectId, changeId));
    return res.data;
  },

  async getAudit(projectId, changeId) {
    const res = await axiosClient.get(ENDPOINTS.SCOPE_CHANGES.AUDIT(projectId, changeId));
    return res.data;
  },

  // === Public Token Routes ===
  async getPublic(token) {
    try {
      const res = await publicAxios.get(ENDPOINTS.SCOPE_CHANGES.PUBLIC_GET(token));
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },

  async approvePublic(token, payload) {
    try {
      const res = await publicAxios.post(ENDPOINTS.SCOPE_CHANGES.PUBLIC_APPROVE(token), payload);
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },

  async rejectPublic(token, reason) {
    try {
      const res = await publicAxios.post(ENDPOINTS.SCOPE_CHANGES.PUBLIC_REJECT(token), { reason });
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },

  async clarifyPublic(token, comment) {
    try {
      const res = await publicAxios.post(ENDPOINTS.SCOPE_CHANGES.PUBLIC_CLARIFY(token), { comment });
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },
};
