import React, { useEffect, useState } from 'react';
import {
  Search,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  XCircle,
  Star,
  CheckCircle2,
  Clock,
  Ban,
  ShieldCheck,
  Calendar,
  Package,
  ShoppingBag,
  User,
  Bell,
  AlertCircle,
} from 'lucide-react';
import { useReviews } from '../../context/ReviewContext';

const REVIEW_STATUS_OPTIONS = [
  { label: 'All Reviews', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
];

const REVIEW_SORT_OPTIONS = [
  { label: 'Newest First', value: 'newest' },
  { label: 'Oldest First', value: 'oldest' },
  { label: 'Highest Rating', value: 'rating_high' },
  { label: 'Lowest Rating', value: 'rating_low' },
];

const statusBadge = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'approved':
      return 'bg-green-100 text-green-700 border border-green-200';
    case 'rejected':
      return 'bg-red-100 text-red-700 border border-red-200';
    default:
      return 'bg-amber-100 text-amber-800 border border-amber-200';
  }
};

const statusIcon = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'approved':
      return <CheckCircle2 size={13} className="text-green-600 inline mr-1" />;
    case 'rejected':
      return <Ban size={13} className="text-red-600 inline mr-1" />;
    default:
      return <Clock size={13} className="text-amber-600 inline mr-1" />;
  }
};

const StarRatingDisplay = ({ rating = 0, size = 14 }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        size={size}
        className={star <= Number(rating) ? 'text-amber-500 fill-amber-400' : 'text-gray-300'}
      />
    ))}
  </span>
);

export default function Reviews() {
  const {
    reviews,
    summary,
    loading,
    error,
    refreshing,
    currentPage,
    totalPages,
    totalCount,
    searchInput,
    committedSearch,
    statusFilter,
    sortBy,
    viewModalOpen,
    selectedReview,
    loadingDetails,
    detailsError,
    moderatingId,
    moderationError,
    pageNumbers,
    startRow,
    endRow,
    setSearchInput,
    setCurrentPage,
    fetchReviews,
    handleRefresh,
    commitSearch,
    handleSearchKey,
    clearSearch,
    handleStatusFilterChange,
    handleSortChange,
    handlePageChange,
    openViewModal,
    closeViewModal,
    moderateReview,
  } = useReviews();

  const [adminNote, setAdminNote] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);

  useEffect(() => {
    setCurrentPage(1);
    fetchReviews(1);
  }, [statusFilter, committedSearch, sortBy, fetchReviews, setCurrentPage]);

  const handleOpenReviewModal = async (rev) => {
    setAdminNote(rev?.adminNote || '');
    setActionFeedback(null);
    const detailed = await openViewModal(rev);
    if (detailed) {
      setAdminNote(detailed.adminNote || '');
    }
  };

  const handleModerateAction = async (reviewId, action, note = '') => {
    setActionFeedback(null);
    try {
      await moderateReview(reviewId, action, note);
      setActionFeedback({
        type: 'success',
        text:
          action === 'approve'
            ? 'Review approved and published to Product Details.'
            : 'Review rejected and excluded from public ratings.',
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.message || 'Unable to update review status.',
      });
    }
  };

  return (
    <div className="min-h-screen bg-white px-4 sm:px-6 py-6 sm:py-8 rounded-md">
      <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <Star className="text-[#7E3540] fill-[#7E3540]/20" size={22} />
              Product Reviews
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Moderate customer verified-purchase reviews before publishing them publicly.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-gray-300
                       bg-white text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 shadow-sm w-full sm:w-auto"
          >
            <RefreshCw size={15} className={refreshing || loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </header>

        {/* Pending Review Notification Banner */}
        {summary.pendingCount > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5">
              <Bell size={16} className="text-amber-600 shrink-0" />
              <span>
                <strong>{summary.pendingCount}</strong> pending verified-purchase{' '}
                {summary.pendingCount === 1 ? 'review awaits' : 'reviews await'} moderation.
              </span>
            </div>
            {statusFilter !== 'pending' && (
              <button
                type="button"
                onClick={() => handleStatusFilterChange('pending')}
                className="text-xs font-semibold text-[#7E3540] underline self-start sm:self-auto"
              >
                View Pending Queue
              </button>
            )}
          </div>
        )}

        {/* Summary Counters + Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {REVIEW_STATUS_OPTIONS.map((opt) => {
            const count =
              opt.value === 'all'
                ? summary.totalCount
                : opt.value === 'pending'
                  ? summary.pendingCount
                  : opt.value === 'approved'
                    ? summary.approvedCount
                    : summary.rejectedCount;
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleStatusFilterChange(opt.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#7E3540] text-white border-[#7E3540]'
                    : 'bg-[#FAF7F5] text-gray-700 border-[#FAECE0] hover:border-[#7E3540]/40'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search by customer, product, order reference, or review text…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={handleSearchKey}
                className="h-10 w-full border border-gray-300 pl-9 pr-9 text-sm rounded-l-lg focus:ring-2 focus:ring-[#7E3540]/15 focus:border-[#7E3540] outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label="Clear search"
                >
                  <XCircle size={15} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={commitSearch}
              className="h-10 px-4 text-xs sm:text-sm font-medium bg-[#7E3540] text-white rounded-r-lg hover:bg-[#672933] transition-colors shrink-0"
            >
              Search
            </button>
          </div>

          <select
            value={sortBy}
            onChange={(e) => handleSortChange(e.target.value)}
            className="h-10 px-3 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white text-gray-700 outline-none focus:ring-2 focus:ring-[#7E3540]/15 focus:border-[#7E3540]"
            aria-label="Sort reviews"
          >
            {REVIEW_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Error Banner */}
        {(error || actionFeedback) && (
          <div
            className={`px-4 py-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 border ${
              error || actionFeedback?.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-green-50 border-green-200 text-green-700'
            }`}
            role="status"
          >
            <AlertCircle size={16} className="shrink-0" />
            <span>{error || actionFeedback?.text}</span>
          </div>
        )}

        {/* Table / Cards */}
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-2xs">
          {loading ? (
            <div className="py-16 text-center text-sm text-gray-500 flex flex-col items-center gap-2">
              <RefreshCw size={22} className="animate-spin text-[#7E3540]" />
              <span>Loading customer reviews...</span>
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-16 text-center px-4 text-gray-500">
              <Star size={32} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm font-medium text-gray-700">No reviews match this filter</p>
              <p className="text-xs text-gray-400 mt-1">
                Switch status filters or clear your search query to see other reviews.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#FAF7F5] border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Rating</th>
                      <th className="px-4 py-3 font-semibold">Review</th>
                      <th className="px-4 py-3 font-semibold">Order Ref</th>
                      <th className="px-4 py-3 font-semibold">Submitted</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                    {reviews.map((rev) => {
                      const isPending = rev.status === 'pending';
                      const isRowBusy = moderatingId === rev.id;
                      return (
                        <tr key={rev.id} className="hover:bg-[#FAF7F5]/60 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{rev.customerName}</div>
                            <div className="text-[11px] text-gray-400">{rev.customerIdentifier}</div>
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-800 max-w-[160px] truncate">
                            {rev.productName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StarRatingDisplay rating={rev.rating} />
                          </td>
                          <td className="px-4 py-3 max-w-[220px]">
                            <p className="text-xs text-gray-600 line-clamp-2">{rev.reviewText}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-700 whitespace-nowrap">
                            #{rev.orderReference}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                            {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${statusBadge(
                                rev.status
                              )}`}
                            >
                              {statusIcon(rev.status)}
                              {rev.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenReviewModal(rev)}
                                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100"
                                title="View full review"
                              >
                                <Eye size={14} />
                              </button>
                              {isPending && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => handleModerateAction(rev.id, 'approve')}
                                    className="px-2.5 py-1 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => handleModerateAction(rev.id, 'reject')}
                                    className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-gray-100">
                {reviews.map((rev) => {
                  const isPending = rev.status === 'pending';
                  const isRowBusy = moderatingId === rev.id;
                  return (
                    <div key={rev.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{rev.productName}</div>
                          <div className="text-xs text-gray-500">
                            {rev.customerName} ({rev.customerIdentifier}) • #{rev.orderReference}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${statusBadge(
                            rev.status
                          )}`}
                        >
                          {rev.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <StarRatingDisplay rating={rev.rating} />
                        <span className="text-[11px] text-gray-400">
                          {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>

                      <p className="text-xs text-gray-700 line-clamp-3">{rev.reviewText}</p>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenReviewModal(rev)}
                          className="flex-1 py-1.5 px-3 text-xs font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                        >
                          View Details
                        </button>
                        {isPending && (
                          <>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleModerateAction(rev.id, 'approve')}
                              className="py-1.5 px-3 text-xs font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleModerateAction(rev.id, 'reject')}
                              className="py-1.5 px-3 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        {totalCount > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-500">
            <span>
              Showing {startRow}–{endRow} of {totalCount} review{totalCount !== 1 ? 's' : ''}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronLeft size={14} />
                </button>
                {pageNumbers.map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => handlePageChange(pg)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                      pg === currentPage
                        ? 'bg-[#7E3540] text-white border-[#7E3540]'
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {pg}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Review Details & Moderation Modal */}
      {viewModalOpen && selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={closeViewModal} />
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b bg-[#FAF7F5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Review #{selectedReview.id}
                </h2>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${statusBadge(
                    selectedReview.status
                  )}`}
                >
                  {selectedReview.status}
                </span>
              </div>
              <button
                type="button"
                onClick={closeViewModal}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/70"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {loadingDetails ? (
                <div className="py-10 text-center text-sm text-gray-500">
                  <RefreshCw size={20} className="animate-spin mx-auto mb-2 text-[#7E3540]" />
                  Loading review details...
                </div>
              ) : detailsError ? (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {detailsError}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl border bg-gray-50/70">
                      <div className="text-gray-400 flex items-center gap-1 mb-1">
                        <User size={12} /> Customer
                      </div>
                      <div className="font-semibold text-gray-900">{selectedReview.customerName}</div>
                      <div className="text-[11px] text-gray-500">{selectedReview.customerIdentifier}</div>
                    </div>

                    <div className="p-3 rounded-xl border bg-gray-50/70">
                      <div className="text-gray-400 flex items-center gap-1 mb-1">
                        <Package size={12} /> Product
                      </div>
                      <div className="font-semibold text-gray-900">{selectedReview.productName}</div>
                      {selectedReview.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-green-700 font-medium mt-0.5">
                          <ShieldCheck size={12} /> Verified Purchase
                        </span>
                      )}
                    </div>

                    <div className="p-3 rounded-xl border bg-gray-50/70">
                      <div className="text-gray-400 flex items-center gap-1 mb-1">
                        <ShoppingBag size={12} /> Delivered Order
                      </div>
                      <div className="font-semibold text-gray-900 font-mono">
                        #{selectedReview.orderReference}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border bg-gray-50/70">
                      <div className="text-gray-400 flex items-center gap-1 mb-1">
                        <Calendar size={12} /> Submitted On
                      </div>
                      <div className="font-semibold text-gray-900">
                        {new Date(selectedReview.createdAt).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                      Customer Rating & Feedback
                    </div>
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
                      <div className="flex items-center gap-2">
                        <StarRatingDisplay rating={selectedReview.rating} size={16} />
                        <span className="text-xs font-semibold text-gray-700">
                          {selectedReview.rating} / 5
                        </span>
                      </div>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                        {selectedReview.reviewText}
                      </p>
                    </div>
                  </div>

                  {selectedReview.status === 'pending' ? (
                    <div className="p-4 rounded-xl border border-[#FAECE0] bg-[#FAF7F5] space-y-3">
                      <label className="block text-xs font-semibold text-gray-700">
                        Moderation Note (optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        placeholder="Add an internal note for approval or rejection reason..."
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 p-2.5 text-xs bg-white outline-none focus:ring-2 focus:ring-[#7E3540]/15 focus:border-[#7E3540]"
                      />

                      {(moderationError || actionFeedback) && (
                        <div
                          className={`p-2.5 rounded-lg text-xs ${
                            moderationError || actionFeedback?.type === 'error'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-green-50 text-green-700 border border-green-200'
                          }`}
                        >
                          {moderationError || actionFeedback?.text}
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={moderatingId === selectedReview.id}
                          onClick={() => handleModerateAction(selectedReview.id, 'reject', adminNote)}
                          className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                        >
                          Reject Review
                        </button>
                        <button
                          type="button"
                          disabled={moderatingId === selectedReview.id}
                          onClick={() => handleModerateAction(selectedReview.id, 'approve', adminNote)}
                          className="px-4 py-2 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50"
                        >
                          Approve Review
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border bg-gray-50 text-xs text-gray-600 space-y-1">
                      <div className="font-semibold text-gray-800 capitalize">
                        Moderated: {selectedReview.status}
                      </div>
                      {selectedReview.reviewedAt && (
                        <div>
                          Reviewed on {new Date(selectedReview.reviewedAt).toLocaleString('en-IN')}
                          {selectedReview.reviewedByAdminName
                            ? ` by ${selectedReview.reviewedByAdminName}`
                            : ''}
                        </div>
                      )}
                      {selectedReview.adminNote && (
                        <div>Internal note: {selectedReview.adminNote}</div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-3.5 border-t bg-gray-50 flex justify-end">
              <button
                type="button"
                onClick={closeViewModal}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
