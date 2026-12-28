import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../api/axios.js";

const SECTIONS = ["sales", "satisfaction", "volume", "revenue", "products"];

const ENDPOINTS = {
  sales: "sales-summary",
  satisfaction: "customer-satisfaction",
  volume: "volume-service",
  revenue: "revenue",
  products: "top-products",
};

const DashboardContext = createContext(null);

export const DashboardProvider = ({ children }) => {
  const [loading, setLoading] = useState(
    Object.fromEntries(SECTIONS.map((k) => [k, true]))
  );
  const [data, setData] = useState(
    Object.fromEntries(SECTIONS.map((k) => [k, null]))
  );
  const [errors, setErrors] = useState(
    Object.fromEntries(SECTIONS.map((k) => [k, null]))
  );

  const fetchSection = useCallback(async (key) => {
    const endpoint = ENDPOINTS[key];
    setLoading((l) => ({ ...l, [key]: true }));
    setErrors((e) => ({ ...e, [key]: null }));
    try {
      const { data: json } = await api.get(`/api/admin/dashboard/${endpoint}`);
      setData((d) => ({ ...d, [key]: json }));
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to load data.";
      setErrors((e) => ({ ...e, [key]: msg }));
    } finally {
      setLoading((l) => ({ ...l, [key]: false }));
    }
  }, []);

  const refreshAll = useCallback(() => {
    return Promise.all(SECTIONS.map((key) => fetchSection(key)));
  }, [fetchSection]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const isRefreshing = Object.values(loading).some(Boolean);

  return (
    <DashboardContext.Provider
      value={{ loading, data, errors, isRefreshing, refreshAll, retrySection: fetchSection }}
    >
      {children}
    </DashboardContext.Provider>
  );
};

export const useDashboard = () => {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used inside <DashboardProvider>");
  return ctx;
};
