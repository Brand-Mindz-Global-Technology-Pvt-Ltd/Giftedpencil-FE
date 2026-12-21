import { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  fetchCoupons,
  createCoupon,
  updateCoupon,
  updateCouponStatus,
} from "../api/couponapi.js";

const CouponContext = createContext(null);

export const CouponProvider = ({ children }) => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const loadCoupons = useCallback(async (filters = {}) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchCoupons(filters);
      if (res && Array.isArray(res.data)) {
        setCoupons(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      } else if (Array.isArray(res)) {
        setCoupons(res);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to load coupons");
    } finally {
      setLoading(false);
    }
  }, []);

  const addCoupon = async (payload) => {
    const res = await createCoupon(payload);
    await loadCoupons();
    return res;
  };

  const editCoupon = async (id, payload) => {
    const res = await updateCoupon(id, payload);
    await loadCoupons();
    return res;
  };

  const toggleStatus = async (id, nextStatus) => {
    const res = await updateCouponStatus(id, nextStatus);
    setCoupons((prev) =>
      prev.map((c) => (c.id === id ? { ...c, is_active: Boolean(nextStatus) } : c))
    );
    return res;
  };

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  return (
    <CouponContext.Provider
      value={{
        coupons,
        loading,
        error,
        pagination,
        loadCoupons,
        addCoupon,
        editCoupon,
        toggleStatus,
      }}
    >
      {children}
    </CouponContext.Provider>
  );
};

export const useCoupons = () => {
  const ctx = useContext(CouponContext);
  if (!ctx) {
    throw new Error("useCoupons must be used inside CouponProvider");
  }
  return ctx;
};
