import { useState } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Edit2,
  Eye,
  EyeOff,
  CheckCircle,
  AlertCircle,
  X,
  RefreshCw,
  Tag,
} from "lucide-react";
import { useCoupons } from "../../context/CouponContext";

function toInputDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDisplayDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function Coupons() {
  const { coupons, loading, error, loadCoupons, addCoupon, editCoupon, toggleStatus } = useCoupons();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Form fields (10 required fields)
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [shippingDiscountMethod, setShippingDiscountMethod] = useState("fixed");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("");
  const [isActive, setIsActive] = useState(true);

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: "", message: "" }), 4500);
  };

  const applyFilters = (searchVal = searchTerm, statusVal = statusFilter) => {
    const params = {};
    if (searchVal.trim()) params.search = searchVal.trim().toUpperCase();
    if (statusVal === "active") params.is_active = true;
    if (statusVal === "inactive") params.is_active = false;
    loadCoupons(params);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    applyFilters(searchTerm, statusFilter);
  };

  const handleFilterChange = (val) => {
    setStatusFilter(val);
    applyFilters(searchTerm, val);
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    setCode("");
    setDiscountType("percentage");
    setDiscountValue("");
    setShippingDiscountMethod("fixed");
    setMinOrderAmount("0");
    setMaxDiscountAmount("");
    setStartsAt("");
    setExpiresAt("");
    setUsageLimit("");
    setPerUserLimit("");
    setIsActive(true);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    setCode(coupon.code || "");
    setDiscountType(coupon.discount_type || "percentage");
    setDiscountValue(String(coupon.discount_value ?? ""));
    setShippingDiscountMethod(coupon.shipping_discount_method || "fixed");
    setMinOrderAmount(String(coupon.min_order_amount ?? 0));
    setMaxDiscountAmount(coupon.max_discount_amount !== null && coupon.max_discount_amount !== undefined ? String(coupon.max_discount_amount) : "");
    setStartsAt(toInputDateTime(coupon.starts_at));
    setExpiresAt(toInputDateTime(coupon.expires_at));
    setUsageLimit(coupon.usage_limit !== null && coupon.usage_limit !== undefined ? String(coupon.usage_limit) : "");
    setPerUserLimit(coupon.per_user_limit !== null && coupon.per_user_limit !== undefined ? String(coupon.per_user_limit) : "");
    setIsActive(Boolean(coupon.is_active));
    setFormError("");
    setModalOpen(true);
  };

  const validateForm = () => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return "Coupon code is required.";
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) {
      return "Coupon code must be 3–32 characters (letters, numbers, - or _).";
    }

    const dv = Number(discountValue);
    if (!Number.isFinite(dv) || (discountType === "shipping" && shippingDiscountMethod === "free_shipping" ? dv !== 0 : dv <= 0)) {
      return "Discount value must be greater than zero.";
    }
    if ((discountType === "percentage" || (discountType === "shipping" && shippingDiscountMethod === "percentage")) && dv > 100) {
      return "Percentage discount cannot exceed 100%.";
    }

    const minOrder = minOrderAmount === "" ? 0 : Number(minOrderAmount);
    if (!Number.isFinite(minOrder) || minOrder < 0) {
      return "Minimum order value cannot be negative.";
    }

    if (maxDiscountAmount !== "") {
      const maxDisc = Number(maxDiscountAmount);
      if (!Number.isFinite(maxDisc) || maxDisc <= 0) {
        return "Maximum discount amount must be positive when provided.";
      }
    }

    if (!expiresAt) {
      return "Expiry date is required.";
    }

    if (startsAt && new Date(expiresAt) <= new Date(startsAt)) {
      return "Expiry date must be later than start date.";
    }

    if (usageLimit !== "") {
      const ul = Number(usageLimit);
      if (!Number.isInteger(ul) || ul <= 0) {
        return "Usage limit must be a positive integer.";
      }
    }

    if (perUserLimit !== "") {
      const pul = Number(perUserLimit);
      if (!Number.isInteger(pul) || pul <= 0) {
        return "Per-user usage limit must be a positive integer.";
      }
    }

    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErr = validateForm();
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setSubmitting(true);
    setFormError("");
    const payload = {
      code: code.trim().toUpperCase(),
      discount_type: discountType,
      shipping_discount_method: discountType === "shipping" ? shippingDiscountMethod : null,
      discount_value: Number(discountValue),
      min_order_amount: minOrderAmount === "" ? 0 : Number(minOrderAmount),
      max_discount_amount: maxDiscountAmount === "" ? null : Number(maxDiscountAmount),
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      expires_at: new Date(expiresAt).toISOString(),
      usage_limit: usageLimit === "" ? null : Number(usageLimit),
      per_user_limit: perUserLimit === "" ? null : Number(perUserLimit),
      is_active: isActive,
    };

    try {
      if (editingCoupon) {
        await editCoupon(editingCoupon.id, payload);
        showNotification("success", `Coupon ${payload.code} updated successfully.`);
      } else {
        await addCoupon(payload);
        showNotification("success", `Coupon ${payload.code} created successfully.`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.response?.data?.message || err.message || "Failed to save coupon.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (coupon) => {
    try {
      const next = !coupon.is_active;
      await toggleStatus(coupon.id, next);
      showNotification("success", `Coupon ${coupon.code} ${next ? "activated" : "deactivated"}.`);
    } catch (err) {
      showNotification("error", err?.response?.data?.message || err.message || "Failed to update status.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-6 h-6 text-[#7E3540]" />
            Coupon Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, edit, and manage promotional discount codes for customers.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7E3540] text-white text-sm font-semibold hover:bg-[#672933] transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Coupon
        </button>
      </div>

      {/* Feedback Toast */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-sm">
        <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
              placeholder="Search by coupon code..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20 focus:border-[#7E3540]"
            />
          </div>
          <button
            type="submit"
            className="admin-btn-primary"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => handleFilterChange(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20"
            aria-label="Filter by status"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={() => applyFilters()}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Min Order</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No coupons found. Click &ldquo;Add Coupon&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-4 py-3 font-semibold text-slate-900 tracking-wide">
                      {coupon.code}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {coupon.discount_type === "percentage"
                        ? `${coupon.discount_value}%${
                            coupon.max_discount_amount ? ` (Max \u20B9${coupon.max_discount_amount})` : ""
                          }`
                        : coupon.discount_type === "shipping"
                          ? coupon.shipping_discount_method === "free_shipping"
                            ? "Shipping Discount - Free Shipping"
                            : `Shipping Discount - ${coupon.shipping_discount_method === "percentage" ? `${coupon.discount_value}%` : `\u20B9${Number(coupon.discount_value).toFixed(2)}`} ${coupon.shipping_discount_method === "percentage" ? "Percentage" : "Fixed Amount"}`
                          : `\u20B9${Number(coupon.discount_value).toFixed(2)} Fixed`}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {"\u20B9"}{Number(coupon.min_order_amount || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDisplayDate(coupon.expires_at)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {coupon.used_count || 0} / {coupon.usage_limit ?? "∞"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          coupon.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {coupon.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(coupon)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                          title="Edit Coupon"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(coupon)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                          title={coupon.is_active ? "Deactivate Coupon" : "Activate Coupon"}
                        >
                          {coupon.is_active ? (
                            <EyeOff className="w-4 h-4 text-amber-600" />
                          ) : (
                            <Eye className="w-4 h-4 text-emerald-600" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen &&
        createPortal(
          <div className="admin-portal fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : "Add New Coupon"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                {formError && (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Coupon Code *
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="WELCOME10"
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl uppercase focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Discount Type *
                    </label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#7E3540]"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount {"\u20B9"}</option>
                      <option value="shipping">Shipping Discount</option>
                    </select>
                  </div>
                  {discountType === "shipping" && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Shipping Discount Method *
                      </label>
                      <select
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#7E3540]"
                        value={shippingDiscountMethod}
                        onChange={(e) => {
                          setShippingDiscountMethod(e.target.value);
                          if (e.target.value === "free_shipping") setDiscountValue("0");
                        }}
                      >
                        <option value="fixed">Fixed Amount {"\u20B9"}</option>
                        <option value="percentage">Percentage (%)</option>
                        <option value="free_shipping">Free Shipping</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {discountType === "shipping" ? (shippingDiscountMethod === "fixed" ? "Shipping Discount Amount (\u20B9) *" : shippingDiscountMethod === "percentage" ? "Shipping Discount Percentage (%) *" : "Discount Value") : "Discount Value *"}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={discountType === "shipping" && shippingDiscountMethod === "free_shipping" ? "0" : "0.01"}
                      max={discountType === "percentage" || (discountType === "shipping" && shippingDiscountMethod === "percentage") ? "100" : undefined}
                      disabled={discountType === "shipping" && shippingDiscountMethod === "free_shipping"}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Minimum Order Value {"\u20B9"}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={minOrderAmount}
                      onChange={(e) => setMinOrderAmount(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Max Discount Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={maxDiscountAmount}
                      onChange={(e) => setMaxDiscountAmount(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      value={isActive ? "active" : "inactive"}
                      onChange={(e) => setIsActive(e.target.value === "active")}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#7E3540]"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Expiry Date *
                    </label>
                    <input
                      type="datetime-local"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Overall Usage Limit
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={usageLimit}
                      onChange={(e) => setUsageLimit(e.target.value)}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Per-User Usage Limit
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={perUserLimit}
                      onChange={(e) => setPerUserLimit(e.target.value)}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#7E3540]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="admin-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="admin-btn-primary"
                  >
                    {submitting ? "Saving..." : editingCoupon ? "Update Coupon" : "Create Coupon"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
