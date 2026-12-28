import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { useDashboard } from "../../../context/Dashboardcontext.jsx";
import { Skeleton } from "./Skeletons.jsx";

export default function StockOverview() {
  const { loading, data, errors, retrySection } = useDashboard();
  const isLoading = loading.sales;
  const error = errors.sales;
  const stockData = data.sales?.data || data.sales;

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)]">
        <Skeleton className="h-5 w-40 mb-5" />
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] flex flex-col justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252020]">Low Stock Alerts</h2>
          <p className="text-sm text-[#7E3540] mt-2">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => void retrySection("sales")}
          className="admin-btn-secondary self-start !min-h-[34px] !px-3 !py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const lowStockTop5 = (stockData?.products?.lowStockTop5 ?? []).slice(0, 5);

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#6A5E57] uppercase">
              Inventory Attention
            </p>
            <h2 className="text-base font-bold text-[#252020] mt-0.5">Low Stock Alerts</h2>
          </div>
          <Link
            to="/admin/inventory"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7E3540] hover:text-[#672933]"
          >
            <span>Manage Inventory</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {lowStockTop5.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7A6F68] bg-[#FAF7F5] rounded-lg border border-[#EDE1DB]">
            All active products are sufficiently stocked.
          </div>
        ) : (
          <div className="space-y-2.5">
            {lowStockTop5.map((item, idx) => {
              const qty = Number(item.stock ?? item.stock_quantity ?? 0);
              const isOut = qty <= 0;
              return (
                <div
                  key={item.id || idx}
                  className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-3 bg-[#FFF7F1]/55 border border-[#EDE1DB]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white border border-[#E3CFC6] text-[#7E3540] flex items-center justify-center shrink-0">
                      <AlertTriangle size={14} />
                    </span>
                    <span className="text-sm font-medium text-[#252020] truncate" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                      isOut
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-[#FAECE0] text-[#7E3540] border-[#E3CFC6]"
                    }`}
                  >
                    {isOut ? "Out of stock" : `${qty} left`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
