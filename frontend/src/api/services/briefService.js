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

export const briefService = {
  async getReconciliation(projectId) {
    const res = await axiosClient.get(ENDPOINTS.BRIEFS.RECONCILIATION(projectId));
    return res.data;
  },

  async reconcile(projectId, responseId, payload) {
    const res = await axiosClient.put(ENDPOINTS.BRIEFS.RECONCILE_ONE(projectId, responseId), payload);
    return res.data;
  },

  async generate(projectId, payload = {}) {
    const res = await axiosClient.post(ENDPOINTS.BRIEFS.GENERATE(projectId), payload);
    return res.data;
  },

  async list(projectId) {
    const res = await axiosClient.get(ENDPOINTS.BRIEFS.LIST(projectId));
    return res.data;
  },

  async getDetail(projectId, briefId) {
    const res = await axiosClient.get(ENDPOINTS.BRIEFS.DETAIL(projectId, briefId));
    return res.data;
  },

  async update(projectId, briefId, payload) {
    const res = await axiosClient.patch(ENDPOINTS.BRIEFS.UPDATE(projectId, briefId), payload);
    return res.data;
  },

  async publish(projectId, briefId, expiresInDays = 14) {
    const res = await axiosClient.post(ENDPOINTS.BRIEFS.PUBLISH(projectId, briefId), {
      expires_in_days: expiresInDays,
    });
    return res.data;
  },

  async regenerateLink(projectId, briefId, expiresInDays = 14) {
    const res = await axiosClient.post(ENDPOINTS.BRIEFS.REGENERATE_LINK(projectId, briefId), {
      expires_in_days: expiresInDays,
    });
    return res.data;
  },

  async revoke(projectId, briefId) {
    const res = await axiosClient.post(ENDPOINTS.BRIEFS.REVOKE(projectId, briefId));
    return res.data;
  },

  async exportHtml(projectId, briefId) {
    const res = await axiosClient.get(ENDPOINTS.BRIEFS.EXPORT_HTML(projectId, briefId), {
      responseType: 'blob',
    });
    return res.data;
  },

  // === Public Token Routes ===
  async getPublic(token) {
    try {
      const res = await publicAxios.get(ENDPOINTS.BRIEFS.PUBLIC_GET(token));
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },

  async approvePublic(token, payload) {
    try {
      const res = await publicAxios.post(ENDPOINTS.BRIEFS.PUBLIC_APPROVE(token), payload);
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },

  async requestChangesPublic(token, comment) {
    try {
      const res = await publicAxios.post(ENDPOINTS.BRIEFS.PUBLIC_REQUEST_CHANGES(token), { comment });
      return res.data;
    } catch (err) {
      throw normErr(err);
    }
  },
};
