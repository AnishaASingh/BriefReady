import axiosClient, { setAccessToken } from '../axiosClient';
import { ENDPOINTS } from '../endpoints';

export const authService = {
  async register(payload) {
    const res = await axiosClient.post(ENDPOINTS.AUTH.REGISTER, payload);
    setAccessToken(res.data?.access_token);
    return res.data;
  },

  async login(credentials) {
    const res = await axiosClient.post(ENDPOINTS.AUTH.LOGIN, credentials);
    setAccessToken(res.data?.access_token);
    return res.data;
  },

  async getDemoInfo() {
    const res = await axiosClient.get(ENDPOINTS.AUTH.DEMO_INFO);
    return res.data;
  },

  async demoLogin() {
    const res = await axiosClient.post(ENDPOINTS.AUTH.DEMO_LOGIN);
    setAccessToken(res.data?.access_token);
    return res.data;
  },

  async refresh() {
    const res = await axiosClient.post(ENDPOINTS.AUTH.REFRESH);
    setAccessToken(res.data?.access_token);
    return res.data;
  },

  async logout() {
    try {
      await axiosClient.post(ENDPOINTS.AUTH.LOGOUT);
    } finally {
      setAccessToken(null);
    }
  },

  async me() {
    const res = await axiosClient.get(ENDPOINTS.AUTH.ME);
    return res.data;
  },
};
