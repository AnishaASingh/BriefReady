import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const understandingService = {
  async getOverview(projectId) {
    const res = await axiosClient.get(ENDPOINTS.UNDERSTANDING.OVERVIEW(projectId));
    return res.data;
  },

  async generate(projectId) {
    const res = await axiosClient.post(ENDPOINTS.UNDERSTANDING.GENERATE(projectId));
    return res.data;
  },

  async createRisk(projectId, payload) {
    const res = await axiosClient.post(ENDPOINTS.UNDERSTANDING.RISKS(projectId), payload);
    return res.data;
  },

  async updateRisk(projectId, riskId, payload) {
    const res = await axiosClient.patch(ENDPOINTS.UNDERSTANDING.RISK_DETAIL(projectId, riskId), payload);
    return res.data;
  },

  async deleteRisk(projectId, riskId) {
    await axiosClient.delete(ENDPOINTS.UNDERSTANDING.RISK_DETAIL(projectId, riskId));
  },
};
