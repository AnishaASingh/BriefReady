import axiosClient from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const validationService = {
  async getOverview(projectId, version = null) {
    const params = version ? { version } : {};
    const res = await axiosClient.get(ENDPOINTS.VALIDATION.OVERVIEW(projectId), { params });
    return res.data;
  },

  async reviewRequirement(projectId, requirementId, payload) {
    const res = await axiosClient.post(
      ENDPOINTS.VALIDATION.REVIEW_REQUIREMENT(projectId, requirementId),
      payload
    );
    return res.data;
  },

  async getRequirementReviews(projectId, requirementId) {
    const res = await axiosClient.get(
      ENDPOINTS.VALIDATION.REQUIREMENT_REVIEWS(projectId, requirementId)
    );
    return res.data;
  },

  async createScopeItem(projectId, payload) {
    const res = await axiosClient.post(ENDPOINTS.VALIDATION.SCOPE_ITEMS(projectId), payload);
    return res.data;
  },

  async updateScopeItem(projectId, itemId, payload) {
    const res = await axiosClient.patch(
      ENDPOINTS.VALIDATION.SCOPE_ITEM_DETAIL(projectId, itemId),
      payload
    );
    return res.data;
  },

  async deleteScopeItem(projectId, itemId) {
    await axiosClient.delete(ENDPOINTS.VALIDATION.SCOPE_ITEM_DETAIL(projectId, itemId));
  },

  async getAudit(projectId) {
    const res = await axiosClient.get(ENDPOINTS.VALIDATION.AUDIT(projectId));
    return res.data;
  },
};
