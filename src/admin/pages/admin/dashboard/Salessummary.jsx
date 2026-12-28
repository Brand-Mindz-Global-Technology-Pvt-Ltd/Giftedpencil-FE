import { AlertTriangle, IndianRupee, ShoppingCart, Users } from "lucide-react";
import { useDashboard } from "../../../context/Dashboardcontext.jsx";
import { StatCardSkeleton } from "./Skeletons.jsx";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

export default function SalesSummary() {
  const { loading, data, errors, retrySection } = useDashboard();
  const isLoading = loading.sales;
  const error = errors.sales;
  const salesData = data.sales?.data || data.sales;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[...Array(4)].map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-[#E3CFC6] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-sm text-[#7E3540]">
          <strong>Unable to load summary metrics:</strong> {error}
        </div>
        <button
          type="button"
          onClick={() => void retrySection("sales")}
          className="admin-btn-secondary self-start sm:self-auto !min-h-[34px] !px-3 !py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const sales = salesData?.sales || {};
  const orders = salesData?.orders || {};
  const customers = salesData?.customers || {};
  const products = salesData?.products || {};

  const cards = [
    {
      key: "totalSales",
      title: "Total Sales",
      icon: IndianRupee,
      value: money(sales.total ?? 0),
      secondary: `This Month: ${money(sales.thisMonth ?? 0)} • Last Month: ${money(sales.lastMonth ?? 0)}`,
    },
    {
      key: "totalOrders",
      title: "Total Orders",
      icon: ShoppingCart,
      value: Number(orders.total ?? 0).toLocaleString("en-IN"),
      secondary: `Today's Orders: ${Number(orders.today ?? 0).toLocaleString("en-IN")}`,
    },
    {
      key: "customers",
      title: "Customers",
      icon: Users,
      value: Number(customers.total ?? 0).toLocaleString("en-IN"),
      secondary:
        customers.newToday != null
          ? `New Today: ${Number(customers.newToday).toLocaleString("en-IN")}`
          : "Registered accounts",
    },
    {
      key: "lowStock",
      title: "Low Stock Alerts",
      icon: AlertTriangle,
      value: Number(products.lowStockCount ?? 0).toLocaleString("en-IN"),
      secondary: "Active products at or below 10 units",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {cards.map(({ key, title, icon: Icon, value, secondary }) => (
        <div
          key={key}
          className="bg-white border border-[#E3CFC6] rounded-xl p-4 shadow-[0_2px_10px_rgba(65,35,35,0.04)] hover:border-[#B9827F] transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6A5E57]">
              {title}
            </p>
            <span className="w-8 h-8 rounded-lg bg-[#FFF7F1] border border-[#E3CFC6] text-[#7E3540] flex items-center justify-center shrink-0">
              <Icon size={15} />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#7E3540] mt-2">{value}</p>
          <p className="text-xs text-[#6A5E57] mt-1.5 leading-snug">{secondary}</p>
        </div>
      ))}
    </div>
  );
}
