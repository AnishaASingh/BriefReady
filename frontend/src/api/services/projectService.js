import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const projectService = {
  async list(params = {}) {
    const res = await axiosClient.get(ENDPOINTS.PROJECTS.LIST, { params });
    return res.data;
  },

  async getById(projectId) {
    const res = await axiosClient.get(ENDPOINTS.PROJECTS.DETAIL(projectId));
    return res.data;
  },

  async create(payload) {
    const res = await axiosClient.post(ENDPOINTS.PROJECTS.CREATE, payload);
    return res.data;
  },

  async update(projectId, payload) {
    const res = await axiosClient.put(ENDPOINTS.PROJECTS.UPDATE(projectId), payload);
    return res.data;
  },

  async remove(projectId) {
    await axiosClient.delete(ENDPOINTS.PROJECTS.DELETE(projectId));
  },
};
