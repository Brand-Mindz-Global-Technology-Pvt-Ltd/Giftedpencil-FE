import { RefreshCw } from "lucide-react";
import { useDashboard } from "../../context/Dashboardcontext.jsx";
import SalesSummary from "./dashboard/Salessummary.jsx";
import TotalRevenue from "./dashboard/Totalrevenue.jsx";
import OrderOverview from "./dashboard/OrderOverview.jsx";
import TopProducts from "./dashboard/Topproducts.jsx";
import StockOverview from "./dashboard/Stockoverview.jsx";

export default function Dashboard() {
  const { isRefreshing, refreshAll } = useDashboard();

  return (
    <div className="p-3 sm:p-6 bg-[#FAF7F5] min-h-screen rounded-lg">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Dashboard Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E3CFC6] pb-3.5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#252020]">Dashboard</h1>
            <p className="text-xs sm:text-sm text-[#6A5E57] mt-0.5">
              Overview of your store&apos;s performance and operations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={isRefreshing}
            className="admin-btn-secondary self-start sm:self-auto !min-h-[38px] !px-3.5 !py-1.5"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {/* Four Summary Cards */}
        <SalesSummary />

        {/* Two Analytics Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TotalRevenue />
          <OrderOverview />
        </div>

        {/* Top Selling Products & Low Stock Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TopProducts />
          <StockOverview />
        </div>
      </div>
    </div>
  );
}
