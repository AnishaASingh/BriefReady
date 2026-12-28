import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const estimationService = {
  async generate(projectId, payload = {}) {
    const res = await axiosClient.post(ENDPOINTS.ESTIMATIONS.GENERATE(projectId), payload);
    return res.data;
  },

  async list(projectId) {
    const res = await axiosClient.get(ENDPOINTS.ESTIMATIONS.LIST(projectId));
    return res.data;
  },

  async getLatest(projectId) {
    const res = await axiosClient.get(ENDPOINTS.ESTIMATIONS.LATEST(projectId));
    return res.data;
  },

  async getById(projectId, estimationId) {
    const res = await axiosClient.get(ENDPOINTS.ESTIMATIONS.DETAIL(projectId, estimationId));
    return res.data;
  },

  async adjust(projectId, estimationId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.ESTIMATIONS.ADJUST(projectId, estimationId),
      payload
    );
    return res.data;
  },

  async exportCsv(projectId, estimationId) {
    const res = await axiosClient.get(ENDPOINTS.ESTIMATIONS.EXPORT_CSV(projectId, estimationId), {
      responseType: 'blob',
    });
    const disposition = res.headers?.['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    return {
      blob: res.data,
      filename: match ? match[1] : `briefready-estimate-${estimationId}.csv`,
    };
  },

  async remove(projectId, estimationId) {
    await axiosClient.delete(ENDPOINTS.ESTIMATIONS.DELETE(projectId, estimationId));
  },
};
