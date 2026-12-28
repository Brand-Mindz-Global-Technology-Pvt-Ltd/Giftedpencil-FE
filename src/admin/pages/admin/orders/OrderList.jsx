import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { downloadInvoice, fetchInvoice } from "../../../utils/invoice.js";

import { useOrders } from "../../../context/OrderContext";
import {
  Search,
  Download,
  ChevronDown,
  RefreshCw,
  Package,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";

const ORDER_ACTION_BTN_CLASS =
  "flex-1 sm:flex-none !inline-flex !items-center !justify-center !gap-2 !min-h-[34px] !px-3.5 !py-1.5 !rounded-[8px] !border !border-solid !border-[#7E3540] !bg-[#7E3540] !text-white hover:!bg-[#672933] hover:!border-[#672933] hover:!text-white !text-xs !font-semibold !leading-none !whitespace-nowrap shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:!bg-[#7E3540] disabled:hover:!border-[#7E3540]";

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

const STATUS_LABEL = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  processing: "bg-[#FDF2F4] text-[#7E3540] border-[#E8C8CE]",
  shipped: "bg-slate-100 text-slate-700 border-slate-300",
  delivered: "bg-green-50 text-green-700 border-green-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

const PAYMENT_STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  captured: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};



const TAB_FILTERS = ["All", "pending", "confirmed", "delivered", "cancelled"];

const RUPEE = "\u20B9";
const fmt = {
  date: (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "\u2014",
  currency: (n) => n != null ? `${RUPEE} ${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "\u2014",
  payment: (m) => m === "cod" ? "Cash on Delivery" : m === "razorpay" ? "Razorpay" : m || "\u2014",
  address: (a) => {
    if (!a || typeof a === "string") return a || "\u2014";
    return [a.line1, a.city, a.state, a.pincode].filter(Boolean).join(", ");
  },
};
function CancelModal({ orderId, orderStatus, onConfirm, onClose }) {
  const [reason, setReason] = React.useState("");
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-gray-800">Cancel Order</h3>
        <p className="text-sm text-gray-500">
          Order <span className="font-semibold text-gray-700">#{orderId}</span>
          {orderStatus && (
            <> (Current Status: <span className="capitalize font-semibold text-gray-700">{orderStatus}</span>)</>
          )} will be cancelled.
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for cancellation (optional)"
          rows={3}
          className="w-full border rounded-lg p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-200"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50"
          >
            Go Back
          </button>
          <button
            onClick={() => onConfirm(reason)}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
          >
            Confirm Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function OrderList() {
  const [downloadingInvoiceId, setDownloadingInvoiceId] = React.useState(null);
  const {
    orders,
    loading,
    error,
    activeTab,
    search,
    sort,
    page,
    totalPages,
    total,
    openOrder,
    cancelTarget,
    updatingId,
    isExporting,
    toast,
    setPage,
    setOpenOrder,
    setCancelTarget,
    loadOrders,
    handleStatusChange,
    handleCancelOrder,
    fetchOrderDetails,
    exportOrders,
    handleSearchChange,
    handleTabChange,
    handleSortChange,
    showToast,
  } = useOrders();

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    document.body.style.overflow = openOrder || cancelTarget ? "hidden" : "auto";
  }, [openOrder, cancelTarget]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") {
        setCancelTarget(null);
        setOpenOrder(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setCancelTarget, setOpenOrder]);

  const handleDownloadInvoice = async (orderId) => {
    if (downloadingInvoiceId) return;
    setDownloadingInvoiceId(orderId);
    try {
      const invoice = await fetchInvoice(orderId);
      await downloadInvoice(invoice);
    } catch (err) {
      showToast(
        err.response?.data?.message || err.message || "Failed to download invoice.",
        "error"
      );
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleCancelConfirm = async (reason) => {
    const orderId = cancelTarget;
    setCancelTarget(null);
    await handleCancelOrder(orderId, reason);
  };

  return (
    <div className="p-3 sm:p-6 bg-[#FAF7F5] min-h-screen rounded-lg relative">
      {/* TOAST */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[70] px-4 py-3 rounded-lg shadow-lg text-sm font-medium max-w-[calc(100vw-2.5rem)] ${toast.type === "error" ? "bg-red-600 text-white" : "bg-green-600 text-white"
            }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-5">
        {/* PAGE HEADER */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#252020]">Order Management</h1>
            <p className="text-sm text-[#6A5E57] mt-0.5">
              {loading ? "Loading..." : `${total} order${total !== 1 ? "s" : ""} total`}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={loadOrders} disabled={loading} className="flex items-center gap-1.5 border border-[#E2D6CC] bg-white text-[#3A322D] px-3.5 py-2 rounded-lg text-sm font-medium hover:bg-[#FFF7F1] transition-colors disabled:opacity-50">
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              <span className="hidden xs:inline">Refresh</span>
            </button>
            <button onClick={exportOrders} disabled={isExporting} className="flex items-center gap-1.5 bg-[#7E3540] text-white px-3.5 py-2 rounded-lg text-sm font-medium hover:bg-[#662A33] transition-colors disabled:opacity-50">
              <Download size={14} className={isExporting ? "animate-bounce" : ""} />
              <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
            </button>
          </div>
        </div>
        {/* TABS - horizontal scroll on mobile */}
        <div className="overflow-x-auto -mx-3 sm:mx-0 pb-1">
          <div className="flex gap-1.5 text-sm border-b border-[#E8DCD5] pb-2.5 px-3 sm:px-0 min-w-max sm:min-w-0 sm:flex-wrap">
            {TAB_FILTERS.map((tab) => (
              <button
                key={tab}
                onClick={() => handleTabChange(tab)}
                className={`px-3.5 py-1.5 rounded-full capitalize transition-colors whitespace-nowrap flex-shrink-0 ${activeTab === tab
                    ? "bg-[#7E3540] text-white font-semibold shadow-sm"
                    : "text-[#6A5E57] hover:text-[#7E3540] hover:bg-[#FFF7F1]"
                  }`}
              >
                {tab === "All" ? "All Orders" : STATUS_LABEL[tab]}
              </button>
            ))}
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A7E76]" />
            <input
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by Order ID..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#E2D6CC] rounded-lg text-sm text-[#252020] focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20 focus:border-[#7E3540]"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => handleSortChange(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-white border border-[#E2D6CC] rounded-lg text-sm text-[#252020] focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20 focus:border-[#7E3540]"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="amount_high">Sort: Amount - High</option>
            <option value="amount_low">Sort: Amount - Low</option>
          </select>
        </div>

        {/* ERROR */}
        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg p-4 text-red-600 text-sm">
            <AlertCircle size={17} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={loadOrders} className="ml-auto underline text-xs whitespace-nowrap">
              Retry
            </button>
          </div>
        )}

        {/* SKELETON */}
        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="border-2 border-dashed border-gray-200 rounded-lg p-4 animate-pulse">
                <div className="h-3 bg-gray-200 rounded w-1/3 mb-4" />
                <div className="flex gap-4">
                  <div className="w-14 h-14 bg-gray-200 rounded-md shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* EMPTY */}
        {!loading && !error && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Package size={52} className="mb-3 opacity-30" />
            <p className="text-base font-medium">No orders found</p>
            <p className="text-sm">Try adjusting your filters or search term</p>
          </div>
        )}

        {/* ORDER CARDS */}
        {!loading && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => {
              const isBusy = updatingId === order.orderId;
              const isCancelled = order.orderStatus === "cancelled";
              const isDelivered = order.orderStatus === "delivered";
              const paymentStatusKey = String(order.payment?.status || "").trim().toLowerCase();
              const orderItems = order.items || [];
              const visibleItems = orderItems.slice(0, 1);
              const extraItemsCount = Math.max(0, orderItems.length - 1);
              const isOfflineOrder = String(order.orderId || "").toUpperCase().startsWith("TGP-OFF-");
              const isPaymentPaid = paymentStatusKey === "paid" || paymentStatusKey === "captured";
              const isInvoiceEligible = !isCancelled && (isOfflineOrder || isPaymentPaid);
              const invoiceDisabledReason = !isInvoiceEligible
                ? isCancelled && isOfflineOrder
                  ? "Cancelled orders cannot receive invoices."
                  : "Invoice available after successful payment."
                : undefined;

              return (
                <div
                  key={order.orderId}
                  className={`bg-white border border-[#B9827F] rounded-xl !shadow-[0_4px_16px_rgba(65,35,35,0.10)] hover:!shadow-[0_8px_22px_rgba(126,53,64,0.14)] overflow-hidden transition-[box-shadow,border-color,opacity] ${
                    isBusy ? "opacity-60 pointer-events-none" : ""
                  }`}
                >
                  {/* 1. COMPACT CARD HEADER */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2 bg-[#FFF7F1] border-b border-[#E3CFC6]">
                    <div className="min-w-0 flex items-start sm:items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-lg bg-[#FAECE0] border border-[#E8C8CE] text-[#7E3540] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
                        aria-hidden="true"
                      >
                        <ShoppingBag size={14} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="font-mono font-bold text-sm text-[#252020] break-all">
                            #{order.orderId}
                          </span>
                          <span className="text-xs text-[#7A6F68]">
                            {fmt.date(order.createdAt)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4E4440] mt-0.5 min-w-0">
                          <span className="font-semibold text-[#252020] break-words">
                            {order.customerId?.name || "\u2014"}
                          </span>
                          {order.customerId?.email && (
                            <span className="text-[#7A6F68] break-all">
                              ({order.customerId.email})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end shrink-0 self-start sm:self-center">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border capitalize ${
                          STATUS_STYLE[order.orderStatus] || "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {STATUS_LABEL[order.orderStatus] || order.orderStatus}
                      </span>
                    </div>
                  </div>

                  {/* CARD BODY - product and order summary sections */}
                  <div className="grid grid-cols-1 md:grid-cols-12 bg-white">
                    {/* Left Section: Order Items */}
                    <div className="md:col-span-8 divide-y divide-[#EDE1DB] px-4 bg-white flex flex-col justify-center">
                      {visibleItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <img
                              src={item.image || "https://placehold.co/48x48?text=IMG"}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover border border-[#E8DCD5] shrink-0 bg-[#FAF7F5]"
                              onError={(e) => {
                                e.target.src = "https://placehold.co/48x48?text=IMG";
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm text-[#252020] leading-snug break-words">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7A6F68] mt-0.5">
                                <span>
                                  Qty: <strong className="font-semibold text-[#252020]">{item.qty}</strong>
                                </span>
                                {item.color && <span>{"\u2022"} Color: {item.color}</span>}
                                {item.size && <span>{"\u2022"} Size: {item.size}</span>}
                                {extraItemsCount > 0 && idx === 0 && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF7F1] text-[#7E3540] border border-[#E3CFC6]">
                                    +{extraItemsCount} more
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="min-w-[7.5rem] text-right shrink-0 pl-2">
                            <p className="text-sm font-semibold text-[#252020]">
                              {fmt.currency(item.price * item.qty)}
                            </p>
                            {item.price != null && item.qty > 1 && (
                              <p className="text-[11px] text-[#8A7E76]">
                                {fmt.currency(item.price)} each
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Right Section: Order Summary */}
                    <div className="md:col-span-4 border-t md:border-t-0 md:border-l border-[#E3CFC6] bg-[#FAF4F0] px-4 py-2.5 gap-2 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#7A6F68] font-medium">Payment Method</span>
                          <span className="font-semibold text-[#252020] text-right">
                            {fmt.payment(order.payment?.method)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#7A6F68] font-medium">Payment Status</span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                              PAYMENT_STATUS_STYLE[paymentStatusKey] ||
                              "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {order.payment?.status || "\u2014"}
                          </span>
                        </div>

                        {order.cancelReason && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <span
                              className="text-[11px] text-red-600 truncate max-w-full"
                              title={order.cancelReason}
                            >
                              {"\u26A0"} {order.cancelReason}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2 border-t border-[#E3CFC6] pt-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#7A6F68]">
                          Order Total
                        </span>
                        <span className="text-base sm:text-lg font-bold text-[#7E3540]">
                          {fmt.currency(order.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. CARD FOOTER */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-1.5 bg-[#FFF7F1] border-t border-[#E3CFC6]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-[#6A5E57]">Update Status:</span>
                      <div className="relative inline-block">
                        <select
                          value={order.orderStatus}
                          disabled={isCancelled || isBusy}
                          onChange={(e) => handleStatusChange(order.orderId, e.target.value)}
                          className={`pl-3 pr-7 py-1.5 rounded-lg text-xs font-semibold border appearance-none cursor-pointer capitalize focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20 disabled:opacity-60 disabled:cursor-not-allowed ${
                            STATUS_STYLE[order.orderStatus] ||
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={12}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        />
                      </div>
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
                      <span
                        title={invoiceDisabledReason}
                        className="flex-1 sm:flex-none inline-flex"
                      >
                        <button
                          type="button"
                          disabled={downloadingInvoiceId === order.orderId || !isInvoiceEligible}
                          onClick={() => handleDownloadInvoice(order.orderId)}
                          title={invoiceDisabledReason}
                          aria-label={invoiceDisabledReason || "Download Invoice"}
                          className={`${ORDER_ACTION_BTN_CLASS} w-full`}
                        >
                          <Download size={14} />
                          <span>{downloadingInvoiceId === order.orderId ? "Downloading..." : "Invoice"}</span>
                        </button>
                      </span>

                      <button
                        type="button"
                        onClick={() => fetchOrderDetails(order)}
                        className={ORDER_ACTION_BTN_CLASS}
                      >
                        <span>Show Full Details {"\u2192"}</span>
                      </button>

                      {!isCancelled && !isDelivered && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order.orderId)}
                          className={ORDER_ACTION_BTN_CLASS}
                        >
                          <span>Cancel Order</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3 pt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex items-center gap-1 px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <span className="text-sm text-gray-600">
              Page <span className="font-semibold">{page}</span> of{" "}
              <span className="font-semibold">{totalPages}</span>
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex items-center gap-1 px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>



      {/* ORDER DETAILS MODAL */}
      {openOrder &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="admin-portal fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-3 sm:p-4"
            onClick={() => setOpenOrder(null)}
          >
            <div
              className="bg-white border border-[#B9827F] w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Modal Header */}
            <div className="flex justify-between items-start gap-3 px-5 sm:px-6 py-4 bg-[#FFF7F1] border-b border-[#E3CFC6] shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-[#252020]">Order Details</h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                      STATUS_STYLE[openOrder.orderStatus] || "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {STATUS_LABEL[openOrder.orderStatus] || openOrder.orderStatus}
                  </span>
                </div>
                <p className="text-xs text-[#7A6F68] mt-1">
                  <span className="font-semibold text-[#7E3540]">#{openOrder.orderId}</span>
                  {" \u2022 "}
                  {fmt.date(openOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setOpenOrder(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#E3CFC6] bg-white text-[#7E3540] hover:bg-[#FAECE0] transition-colors shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 p-5 sm:p-6 overflow-y-auto space-y-5 bg-white">
              {/* Customer, Shipping & Payment Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                <div className="rounded-xl border border-[#E3CFC6] bg-[#FAF4F0]/60 p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                    Customer &amp; Contact
                  </p>
                  <p className="font-semibold text-[#252020]">
                    {openOrder.customerId?.name || "\u2014"}
                  </p>
                  {openOrder.customerId?.phone && (
                    <p className="text-xs text-[#4E4440]">Phone: {openOrder.customerId.phone}</p>
                  )}
                  {openOrder.customerId?.email && (
                    <p className="text-xs text-[#4E4440] break-all">
                      Email: {openOrder.customerId.email}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E3CFC6] bg-[#FAF4F0]/60 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                    Payment Summary
                  </p>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#7A6F68]">Method</span>
                    <span className="font-semibold text-[#252020]">
                      {fmt.payment(openOrder.payment?.method)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#7A6F68]">Status</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                        PAYMENT_STATUS_STYLE[
                          String(openOrder.payment?.status || "").trim().toLowerCase()
                        ] || "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {openOrder.payment?.status || "\u2014"}
                    </span>
                  </div>
                  {openOrder.payment?.paidAt && (
                    <p className="text-[11px] text-[#7A6F68]">
                      Paid: {fmt.date(openOrder.payment.paidAt)}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 rounded-xl border border-[#E3CFC6] bg-[#FFF7F1]/60 p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                    Shipping Address
                  </p>
                  <p className="text-xs sm:text-sm text-[#252020] leading-relaxed">
                    {fmt.address(openOrder.shippingAddress)}
                  </p>
                </div>
              </div>

              {/* Status Control */}
              <div className="flex items-center justify-between gap-3 flex-wrap border-y border-[#EFE0D8] py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#6A5E57] font-medium">Update Status:</span>
                  <div className="relative inline-block">
                    <select
                      value={openOrder.orderStatus}
                      disabled={openOrder.orderStatus === "cancelled" || updatingId === openOrder.orderId}
                      onChange={(e) => handleStatusChange(openOrder.orderId, e.target.value)}
                      className={`pl-3 pr-7 py-1.5 rounded-lg text-xs font-semibold border appearance-none cursor-pointer capitalize focus:outline-none focus:ring-2 focus:ring-[#7E3540]/20 disabled:opacity-60 disabled:cursor-not-allowed ${STATUS_STYLE[openOrder.orderStatus] || "bg-gray-100 text-gray-600"}`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                    <ChevronDown
                      size={12}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                  </div>
                </div>
                {openOrder.cancelReason && (
                  <span className="text-xs text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                    Reason: {openOrder.cancelReason}
                  </span>
                )}
              </div>

              {/* All Products Table */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#7E3540] mb-2.5">
                  Products ({openOrder.items?.length || 0})
                </p>
                <div className="overflow-x-auto border border-[#E3CFC6] rounded-xl bg-white">
                  <table className="w-full text-left border-collapse min-w-[460px]">
                    <thead>
                      <tr className="bg-[#FFF7F1] border-b border-[#E3CFC6] text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                        <th className="py-2.5 px-3.5">Product</th>
                        <th className="py-2.5 px-3 text-right">Quantity</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE1DB] text-sm">
                      {(openOrder.items || []).map((item, idx) => (
                        <tr key={idx} className="hover:bg-[#FAF4F0]/50">
                          <td className="py-2.5 px-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={item.image || "https://placehold.co/60x60?text=IMG"}
                                alt={item.name}
                                className="w-10 h-10 rounded-lg object-cover border border-[#E8DCD5] shrink-0 bg-[#FAF7F5]"
                                onError={(e) => {
                                  e.target.src = "https://placehold.co/60x60?text=IMG";
                                }}
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-sm text-[#252020] break-words">
                                  {item.name}
                                </p>
                                {(item.color || item.size) && (
                                  <p className="text-xs text-[#7A6F68] mt-0.5">
                                    {[item.color && `Color: ${item.color}`, item.size && `Size: ${item.size}`]
                                      .filter(Boolean)
                                      .join(" \u2022 ")}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#252020] whitespace-nowrap">
                            {item.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#4E4440] whitespace-nowrap">
                            {fmt.currency(item.price)}
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-semibold text-[#252020] whitespace-nowrap">
                            {fmt.currency(item.price * item.qty)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals Breakdown */}
              <div className="bg-[#FFF7F1] border border-[#E3CFC6] rounded-xl p-4 text-sm space-y-2">
                <div className="flex justify-between text-[#4E4440]">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#252020]">
                    {fmt.currency(openOrder.subtotal ?? openOrder.totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-[#4E4440]">
                  <span>Shipping</span>
                  <span className="font-medium text-[#252020]">
                    {Number(openOrder.shipping || 0) === 0 ? "Free" : fmt.currency(openOrder.shipping)}
                  </span>
                </div>
                {(() => {
                  const discountVal = Number(
                    openOrder.discount ??
                      openOrder.discount_amount ??
                      Math.max(
                        0,
                        Number(openOrder.subtotal ?? openOrder.totalAmount ?? 0) +
                          Number(openOrder.shipping || 0) -
                          Number(openOrder.totalAmount || 0)
                      )
                  );
                  return (
                    <div className="flex justify-between text-[#4E4440]">
                      <span>Discount</span>
                      <span className="font-medium text-[#252020]">
                        {discountVal > 0 ? `-${fmt.currency(discountVal)}` : fmt.currency(0)}
                      </span>
                    </div>
                  );
                })()}
                <div className="flex justify-between font-bold text-[#7E3540] border-t border-[#E3CFC6] pt-2 text-base">
                  <span>Order Total</span>
                  <span>{fmt.currency(openOrder.totalAmount)}</span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap justify-between items-center gap-2 px-5 sm:px-6 py-3.5 bg-[#FFF7F1] border-t border-[#E3CFC6] shrink-0">
              <div>
                {openOrder.orderStatus !== "cancelled" && openOrder.orderStatus !== "delivered" && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenOrder(null);
                      setCancelTarget(openOrder.orderId);
                    }}
                    className="admin-btn-danger"
                  >
                    Cancel Order
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpenOrder(null)}
                className="admin-btn-primary ml-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* CANCEL MODAL */}
      {cancelTarget && (
        <CancelModal
          orderId={cancelTarget}
          orderStatus={orders.find((o) => o.orderId === cancelTarget)?.orderStatus || openOrder?.orderStatus}
          onConfirm={handleCancelConfirm}
          onClose={() => setCancelTarget(null)}
        />
      )}

    </div>
  );
}
