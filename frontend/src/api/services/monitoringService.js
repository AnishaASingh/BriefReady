import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const monitoringService = {
  async getOverview(projectId) {
    const res = await axiosClient.get(ENDPOINTS.MONITORING.OVERVIEW(projectId));
    return res.data;
  },

  async getActivity(projectId, limit = 100) {
    const res = await axiosClient.get(ENDPOINTS.MONITORING.ACTIVITY(projectId, limit));
    return res.data;
  },

  async getReport(projectId, reportType) {
    const res = await axiosClient.get(ENDPOINTS.MONITORING.REPORT(projectId, reportType));
    return res.data;
  },

  async exportCsv(projectId, reportType) {
    const res = await axiosClient.get(ENDPOINTS.MONITORING.EXPORT_CSV(projectId, reportType), {
      responseType: 'blob',
    });
    const disposition = res.headers?.['content-disposition'] || '';
    const match = disposition.match(/filename="([^"]+)"/);
    return {
      blob: res.data,
      filename: match ? match[1] : `briefready-${reportType}.csv`,
    };
  },
};
