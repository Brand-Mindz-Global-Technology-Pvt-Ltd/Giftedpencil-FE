/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import api from '../api/axios.js';

const API_BASE = '/api/admin/reviews';
const ITEMS_PER_PAGE = 10;

const ReviewContext = createContext(undefined);

export const useReviews = () => {
  const context = useContext(ReviewContext);
  if (!context) {
    throw new Error('useReviews must be used within a ReviewProvider');
  }
  return context;
};

export const ReviewProvider = ({ children }) => {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [sortBy, setSortBy] = useState('newest');

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState(null);

  const [moderatingId, setModeratingId] = useState(null);
  const [moderationError, setModerationError] = useState(null);

  const buildParams = useCallback(
    (page) => {
      const p = new URLSearchParams({
        page: String(page),
        limit: String(ITEMS_PER_PAGE),
        status: statusFilter || 'all',
        sortBy: sortBy || 'newest',
      });
      if (committedSearch.trim()) {
        p.set('search', committedSearch.trim());
      }
      return p;
    },
    [statusFilter, sortBy, committedSearch]
  );

  const fetchReviews = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const loadPage = async (targetPage, allowClampRetry) => {
          const res = await api.get(`${API_BASE}?${buildParams(targetPage)}`);
          const data = res.data ?? {};
          const list = Array.isArray(data.data)
            ? data.data
            : Array.isArray(data.reviews)
              ? data.reviews
              : [];
          const pg = data.pagination ?? {};
          const resolvedTotalPages = Math.max(1, Number(pg.totalPages ?? 1));
          const requestedPage = Number(pg.page ?? targetPage);

          if (allowClampRetry && list.length === 0 && requestedPage > resolvedTotalPages) {
            return loadPage(resolvedTotalPages, false);
          }

          return { data, list, resolvedTotalPages, requestedPage, pg };
        };

        const { data, list, resolvedTotalPages, requestedPage, pg } = await loadPage(page, true);

        setReviews(list);
        if (data.summary) {
          setSummary({
            pendingCount: Number(data.summary.pendingCount || 0),
            approvedCount: Number(data.summary.approvedCount || 0),
            rejectedCount: Number(data.summary.rejectedCount || 0),
            totalCount: Number(data.summary.totalCount || 0),
          });
        }
        setCurrentPage(requestedPage);
        setTotalPages(resolvedTotalPages);
        setTotalCount(pg.total ?? list.length);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load product reviews');
      } finally {
        setLoading(false);
        setIsFirstLoad(false);
      }
    },
    [buildParams]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews(currentPage);
    setRefreshing(false);
  }, [fetchReviews, currentPage]);

  const commitSearch = useCallback(() => {
    setCommittedSearch(searchInput.trim());
    setCurrentPage(1);
  }, [searchInput]);

  const handleSearchKey = useCallback(
    (e) => {
      if (e.key === 'Enter') commitSearch();
    },
    [commitSearch]
  );

  const clearSearch = useCallback(() => {
    setSearchInput('');
    setCommittedSearch('');
    setCurrentPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value) => {
    setStatusFilter(value);
    setCurrentPage(1);
  }, []);

  const handleSortChange = useCallback((value) => {
    setSortBy(value);
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback(
    (page) => {
      if (page < 1 || page > totalPages || page === currentPage) return;
      setCurrentPage(page);
      fetchReviews(page);
    },
    [totalPages, currentPage, fetchReviews]
  );

  const openViewModal = useCallback(async (review) => {
    setSelectedReview(review);
    setViewModalOpen(true);
    setLoadingDetails(true);
    setDetailsError(null);
    setModerationError(null);

    try {
      const res = await api.get(`${API_BASE}/${review.id}`);
      const detailed = res.data?.data || res.data?.review || review;
      setSelectedReview(detailed);
      return detailed;
    } catch (err) {
      setDetailsError(err.response?.data?.message || err.message || 'Failed to load review details');
      return null;
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  const closeViewModal = useCallback(() => {
    setViewModalOpen(false);
    setSelectedReview(null);
    setDetailsError(null);
    setModerationError(null);
  }, []);

  const moderateReview = useCallback(
    async (reviewId, action, adminNote = '') => {
      setModeratingId(reviewId);
      setModerationError(null);
      try {
        const endpoint = action === 'approve' ? 'approve' : 'reject';
        const res = await api.post(`${API_BASE}/${reviewId}/${endpoint}`, {
          adminNote: adminNote?.trim() || undefined,
        });
        const updated = res.data?.data || res.data?.review;

        await fetchReviews(currentPage);
        if (selectedReview && selectedReview.id === reviewId && updated) {
          setSelectedReview(updated);
        }
        window.dispatchEvent(new CustomEvent('admin-reviews-updated'));
        return updated;
      } catch (err) {
        const msg =
          err.response?.data?.message || err.message || 'Failed to update review status';
        setModerationError(msg);
        throw new Error(msg);
      } finally {
        setModeratingId(null);
      }
    },
    [currentPage, fetchReviews, selectedReview]
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [totalPages, currentPage]);

  const startRow = totalCount === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endRow = Math.min(currentPage * ITEMS_PER_PAGE, totalCount);

  return (
    <ReviewContext.Provider
      value={{
        reviews,
        summary,
        loading,
        isFirstLoad,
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
      }}
    >
      {children}
    </ReviewContext.Provider>
  );
};
