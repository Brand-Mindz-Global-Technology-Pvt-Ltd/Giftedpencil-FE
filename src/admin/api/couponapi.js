import api from "./axios.js";

const COUPON_API = "/api/admin/coupons";

export const fetchCoupons = async (params = {}) => {
  const response = await api.get(COUPON_API, { params });
  return response.data;
};

export const getCouponById = async (id) => {
  const response = await api.get(`${COUPON_API}/${id}`);
  return response.data;
};

export const createCoupon = async (payload) => {
  const response = await api.post(`${COUPON_API}/create`, payload);
  return response.data;
};

export const updateCoupon = async (id, payload) => {
  const response = await api.put(`${COUPON_API}/${id}`, payload);
  return response.data;
};

export const updateCouponStatus = async (id, is_active) => {
  const response = await api.patch(`${COUPON_API}/${id}/status`, { is_active });
  return response.data;
};
