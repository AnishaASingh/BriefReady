import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const requirementService = {
  async analyze(projectId, language = 'en') {
    const res = await axiosClient.post(
      ENDPOINTS.REQUIREMENTS.ANALYZE(projectId),
      { language },
      { timeout: 65000 }
    );
    return res.data;
  },

  async getLatest(projectId, version = null) {
    const params = version ? { version } : {};
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.LATEST(projectId), { params });
    return res.data;
  },

  async getHistory(projectId) {
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.HISTORY(projectId));
    return res.data;
  },

  async getOne(projectId, requirementId) {
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.DETAIL(projectId, requirementId));
    return res.data;
  },

  async update(projectId, requirementId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.REQUIREMENTS.UPDATE(projectId, requirementId),
      payload
    );
    return res.data;
  },

  async getAmbiguities(projectId, version = null) {
    const params = version ? { version } : {};
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.AMBIGUITIES(projectId), { params });
    return res.data;
  },

  async updateAmbiguity(projectId, ambiguityId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.REQUIREMENTS.UPDATE_AMBIGUITY(projectId, ambiguityId),
      payload
    );
    return res.data;
  },

  async getMissingInformation(projectId, version = null) {
    const params = version ? { version } : {};
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.MISSING_INFO(projectId), { params });
    return res.data;
  },

  async updateMissingInformation(projectId, itemId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.REQUIREMENTS.UPDATE_MISSING_INFO(projectId, itemId),
      payload
    );
    return res.data;
  },

  async getImportantDecisions(projectId, version = null) {
    const params = version ? { version } : {};
    const res = await axiosClient.get(ENDPOINTS.REQUIREMENTS.IMPORTANT_DECISIONS(projectId), {
      params,
    });
    return res.data;
  },

  async updateImportantDecision(projectId, decisionId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.REQUIREMENTS.UPDATE_IMPORTANT_DECISION(projectId, decisionId),
      payload
    );
    return res.data;
  },
};
