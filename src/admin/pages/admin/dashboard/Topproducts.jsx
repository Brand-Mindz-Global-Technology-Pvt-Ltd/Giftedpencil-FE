import { useDashboard } from "../../../context/Dashboardcontext.jsx";
import { Skeleton } from "./Skeletons.jsx";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

export default function TopProducts() {
  const { loading, data, errors, retrySection } = useDashboard();
  const isLoading = loading.products;
  const error = errors.products;
  const productsData = data.products?.data || data.products;

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)]">
        <Skeleton className="h-5 w-40 mb-5" />
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] flex flex-col justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252020]">Top Selling Products</h2>
          <p className="text-sm text-[#7E3540] mt-2">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => void retrySection("products")}
          className="admin-btn-secondary self-start !min-h-[34px] !px-3 !py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const products = (productsData?.products ?? []).slice(0, 5).map((p, idx) => ({
    ...p,
    rank: idx + 1,
    percent: Number(p.percentage || 0),
  }));

  const maxPercent = Math.max(...products.map((p) => p.percent), 1);

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#6A5E57] uppercase">
            Bestsellers
          </p>
          <h2 className="text-base font-bold text-[#252020] mt-0.5">Top Selling Products</h2>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FFF7F1] text-[#7E3540] border border-[#E3CFC6]">
          Top {products.length}
        </span>
      </div>

      {products.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#7A6F68] bg-[#FAF7F5] rounded-lg border border-[#EDE1DB]">
          No product sales recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {products.map((p) => (
            <div
              key={p.productId || p.rank}
              className="rounded-lg p-3 bg-[#FFF7F1]/55 border border-[#EDE1DB] hover:border-[#B9827F] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-white border border-[#E3CFC6] text-[#7E3540] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {p.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#252020] truncate" title={p.name}>
                      {p.name}
                    </p>
                    <p className="text-xs text-[#6A5E57] mt-0.5">
                      {p.category || "Stationery"} &bull; {Number(p.totalSold || 0).toLocaleString("en-IN")} sold
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-[#7E3540]">{money(p.totalSales ?? 0)}</p>
                  <p className="text-[11px] text-[#6A5E57]">{p.percent}% share</p>
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#EDE1DB] mt-2.5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#7E3540] transition-all duration-500"
                  style={{ width: `${Math.min(100, (p.percent / maxPercent) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
