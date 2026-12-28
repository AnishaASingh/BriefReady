import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const notificationService = {
  async getStatus() {
    const res = await axiosClient.get(ENDPOINTS.NOTIFICATIONS.STATUS);
    return res.data;
  },

  async list(projectId, limit = 50) {
    const res = await axiosClient.get(ENDPOINTS.NOTIFICATIONS.LIST(projectId, limit));
    return res.data;
  },

  async send(projectId, payload) {
    const res = await axiosClient.post(ENDPOINTS.NOTIFICATIONS.SEND(projectId), payload, {
      timeout: 25000,
    });
    return res.data;
  },
};
