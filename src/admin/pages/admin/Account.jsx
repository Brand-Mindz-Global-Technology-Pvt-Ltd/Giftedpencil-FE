import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw, Search } from 'lucide-react';
import api from '../../api/axios.js';
import {
  exportAccountReportExcel,
  exportAccountReportPdf,
} from '../../utils/accountReportExport';

const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const TYPE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
];

export default function Account() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    totalSales: 0,
    onlineOrders: 0,
    onlineSales: 0,
    offlineOrders: 0,
    offlineSales: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  // Filters
  const [typeFilter, setTypeFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadSales = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get('/api/admin/accounts/sales', {
          params: {
            type: typeFilter,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            search: committedSearch || undefined,
            page: targetPage,
            limit: 20,
          },
        });
        setRows(data.rows || []);
        setSummary(
          data.summary || {
            totalOrders: 0,
            totalSales: 0,
            onlineOrders: 0,
            onlineSales: 0,
            offlineOrders: 0,
            offlineSales: 0,
          }
        );
        setPage(data.page || targetPage);
        setTotalPages(data.totalPages || 1);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load account sales report.');
      } finally {
        setLoading(false);
      }
    },
    [typeFilter, startDate, endDate, committedSearch, page]
  );

  useEffect(() => {
    loadSales(page);
  }, [loadSales, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setCommittedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setTypeFilter('all');
    setStartDate('');
    setEndDate('');
    setSearchInput('');
    setCommittedSearch('');
    setPage(1);
  };

  const handleExport = async (format) => {
    if (exporting) return;
    setExporting(format);
    setError('');
    try {
      const { data } = await api.get('/api/admin/accounts/sales', {
        params: {
          type: typeFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          search: committedSearch || undefined,
          exportAll: 'true',
        },
      });
      const exportRows = data.rows || [];
      const exportSummary = data.summary || summary;
      const filterMeta = {
        type: typeFilter,
        startDate,
        endDate,
        search: committedSearch,
      };
      if (format === 'excel') {
        exportAccountReportExcel(exportRows, exportSummary, filterMeta);
      } else {
        exportAccountReportPdf(exportRows, exportSummary, filterMeta);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || `Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setExporting('');
    }
  };

  const hasActiveFilters = Boolean(
    typeFilter !== 'all' || startDate || endDate || committedSearch
  );

  return (
    <div className="p-3 sm:p-6 bg-[#FAF7F5] min-h-screen">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* HEADER */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E3CFC6] pb-3.5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#252020]">Account</h1>
            <p className="text-xs text-[#6A5E57] mt-0.5">
              Consolidated sales register (Online &amp; Offline)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadSales(page)}
              disabled={loading}
              className="admin-btn-secondary !min-h-[36px] !px-3 !py-1.5"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => handleExport('excel')}
              disabled={Boolean(exporting) || loading || summary.totalOrders === 0}
              className="admin-btn-secondary !min-h-[36px] !px-3.5 !py-1.5"
            >
              <FileSpreadsheet size={14} />
              {exporting === 'excel' ? 'Exporting...' : 'Export Excel'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={Boolean(exporting) || loading || summary.totalOrders === 0}
              className="admin-btn-primary !min-h-[36px] !px-3.5 !py-1.5"
            >
              <Download size={14} />
              {exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* SEGMENTED TABS + COMPACT FILTER ROW */}
        <div className="bg-white border border-[#E3CFC6] rounded-lg p-3 flex flex-col xl:flex-row gap-3 xl:items-center xl:justify-between">
          <div
            role="tablist"
            aria-label="Order source filter"
            className="inline-flex items-center rounded-lg border border-[#E3CFC6] bg-[#FFF7F1] p-0.5 self-start"
          >
            {TYPE_TABS.map((tab) => {
              const active = typeFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTypeFilter(tab.value);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7E3540] text-white'
                      : 'text-[#6A5E57] hover:text-[#7E3540]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2 flex-1 xl:justify-end"
          >
            <div className="flex items-center gap-1.5">
              <label htmlFor="acc-start-date" className="text-xs font-medium text-[#6A5E57]">
                From
              </label>
              <input
                id="acc-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="admin-input !w-auto !min-h-[36px] !py-1.5 !text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="acc-end-date" className="text-xs font-medium text-[#6A5E57]">
                To
              </label>
              <input
                id="acc-end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="admin-input !w-auto !min-h-[36px] !py-1.5 !text-xs"
              />
            </div>

            <div className="relative min-w-[200px] flex-1 sm:flex-initial sm:w-56">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A7E76] pointer-events-none"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Order ID or customer..."
                className="admin-input !pl-8 !min-h-[36px] !py-1.5 !text-xs"
              />
            </div>

            <button type="submit" className="admin-btn-primary !min-h-[36px] !px-3.5 !py-1.5">
              Search
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="admin-btn-secondary !min-h-[36px] !px-3 !py-1.5"
              >
                Reset
              </button>
            )}
          </form>
        </div>

        {/* ERROR */}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm">
            {error}
          </div>
        )}

        {/* FOUR COMPACT SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-[#E3CFC6] rounded-lg px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6A5E57]">
              Total Orders
            </p>
            <p className="text-xl font-bold text-[#7E3540] mt-1">{summary.totalOrders}</p>
          </div>

          <div className="bg-white border border-[#E3CFC6] rounded-lg px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6A5E57]">
              Total Sales Amount
            </p>
            <p className="text-xl font-bold text-[#7E3540] mt-1">{money(summary.totalSales)}</p>
          </div>

          <div className="bg-[#FFF7F1]/60 border border-[#E3CFC6] rounded-lg px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6A5E57]">
              Online Orders
            </p>
            <p className="text-xl font-bold text-[#252020] mt-1">{summary.onlineOrders}</p>
            <p className="text-xs text-[#6A5E57] mt-1">
              Online Sales Amount:{' '}
              <strong className="text-[#7E3540]">{money(summary.onlineSales)}</strong>
            </p>
          </div>

          <div className="bg-[#FFF7F1]/60 border border-[#E3CFC6] rounded-lg px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6A5E57]">
              Offline Orders
            </p>
            <p className="text-xl font-bold text-[#252020] mt-1">{summary.offlineOrders}</p>
            <p className="text-xs text-[#6A5E57] mt-1">
              Offline Sales Amount:{' '}
              <strong className="text-[#7E3540]">{money(summary.offlineSales)}</strong>
            </p>
          </div>
        </div>

        {/* SALES REGISTER TABLE */}
        <div className="bg-white border border-[#E3CFC6] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-[#FFF7F1] border-b border-[#E3CFC6] text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                  <th className="py-2.5 px-4">Order ID</th>
                  <th className="py-2.5 px-4">Customer Name</th>
                  <th className="py-2.5 px-4">Products</th>
                  <th className="py-2.5 px-4 text-right">Quantity</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">Date &amp; Time</th>
                  <th className="py-2.5 px-4 text-center">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE1DB] text-sm">
                {loading && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#7A6F68]">
                      Loading sales register...
                    </td>
                  </tr>
                )}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#7A6F68]">
                      No paid sales records found for the selected filters.
                    </td>
                  </tr>
                )}
                {!loading &&
                  rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FFF7F1]/60 transition-colors">
                      <td className="py-2.5 px-4 font-medium text-[#252020] whitespace-nowrap">
                        {row.order_reference}
                      </td>
                      <td className="py-2.5 px-4 text-[#252020]">{row.customer_name}</td>
                      <td className="py-2.5 px-4 text-xs text-[#4E4440] max-w-xs">
                        {row.products}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#252020]">{row.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#7E3540] whitespace-nowrap">
                        {money(row.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#4E4440] whitespace-nowrap">
                        {formatDateTime(row.created_at)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                            row.type === 'Online'
                              ? 'bg-[#FFF7F1] text-[#7E3540] border-[#E3CFC6]'
                              : 'bg-white text-[#4E4440] border-[#D8C5BC]'
                          }`}
                        >
                          {row.type}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="admin-btn-secondary !min-h-[34px] !px-3 !py-1"
            >
              Previous
            </button>
            <span className="text-xs text-[#6A5E57]">
              Page <span className="font-semibold text-[#252020]">{page}</span> of{' '}
              <span className="font-semibold text-[#252020]">{totalPages}</span>
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="admin-btn-secondary !min-h-[34px] !px-3 !py-1"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
