import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const dashboardService = {
  async getSummary() {
    const res = await axiosClient.get(ENDPOINTS.DASHBOARD.SUMMARY);
    return res.data;
  },

  async healthCheck() {
    const res = await axiosClient.get(ENDPOINTS.HEALTH);
    return res.data;
  },
};
