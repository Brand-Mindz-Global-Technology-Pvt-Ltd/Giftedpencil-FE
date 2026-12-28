import { useState } from "react";
import { Download } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import * as XLSX from "xlsx";
import { useDashboard } from "../../../context/Dashboardcontext.jsx";
import { Skeleton, ChartSkeleton } from "./Skeletons.jsx";

const TABS = [
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const RevenueTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const periodSum = payload.reduce((s, p) => s + Number(p.value || 0), 0);
  return (
    <div className="bg-[#252020] text-white rounded-lg px-3 py-2 text-xs shadow-md border border-[#4E4440]">
      <p className="font-semibold text-[#FFF7F1] mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex justify-between gap-4">
          <span className="text-[#E3CFC6]">
            {p.dataKey === "onlineRevenue" ? "Prepaid / Non-COD" : "COD"}:
          </span>
          <span className="font-semibold">{money(p.value)}</span>
        </p>
      ))}
      <div className="border-t border-[#4E4440] mt-1 pt-1 flex justify-between gap-4 font-semibold">
        <span>Total:</span>
        <span>{money(periodSum)}</span>
      </div>
    </div>
  );
};

export default function TotalRevenue() {
  const { loading, data, errors, retrySection } = useDashboard();
  const isLoading = loading.revenue;
  const error = errors.revenue;
  const revenueData = data.revenue?.data || data.revenue;
  const [activeTab, setActiveTab] = useState("weekly");

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)]">
        <Skeleton className="h-5 w-36 mb-4" />
        <ChartSkeleton height="240px" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl p-5 border border-[#E3CFC6] flex flex-col justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252020]">Revenue Analytics</h2>
          <p className="text-sm text-[#7E3540] mt-2">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => void retrySection("revenue")}
          className="admin-btn-secondary self-start !min-h-[34px] !px-3 !py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const chartData = (() => {
    if (!revenueData) return [];
    if (activeTab === "weekly") return revenueData.weeklyChartData ?? [];
    if (activeTab === "yearly") return revenueData.yearlyChartData ?? [];
    return revenueData.chartData ?? [];
  })();

  const totalPrepaid = chartData.reduce((sum, d) => sum + (d.onlineRevenue ?? 0), 0);
  const totalCod = chartData.reduce((sum, d) => sum + (d.codRevenue ?? 0), 0);
  const totalRevenue = totalPrepaid + totalCod;

  const periodLabel =
    activeTab === "weekly"
      ? "Last 7 Days"
      : activeTab === "yearly"
        ? "Last 5 Years"
        : "Last 6 Months";

  const handleExport = () => {
    const chartSheet = XLSX.utils.json_to_sheet(
      chartData.map((d) => ({
        Period: d.name,
        "Prepaid / Non-COD (INR)": d.onlineRevenue ?? 0,
        "COD (INR)": d.codRevenue ?? 0,
        "Total Revenue (INR)": (d.onlineRevenue ?? 0) + (d.codRevenue ?? 0),
      }))
    );

    const summary = revenueData?.summary ?? {};
    const lastWeek = summary.lastWeek ?? { onlineRevenue: 0, codRevenue: 0, total: 0 };
    const lastMonth = summary.lastMonth ?? { onlineRevenue: 0, codRevenue: 0, total: 0 };

    const summarySheet = XLSX.utils.json_to_sheet([
      { Metric: "Last Week — Prepaid / Non-COD (INR)", Value: lastWeek.onlineRevenue },
      { Metric: "Last Week — COD (INR)", Value: lastWeek.codRevenue },
      { Metric: "Last Week — Total (INR)", Value: lastWeek.total },
      { Metric: "Last Month — Prepaid / Non-COD (INR)", Value: lastMonth.onlineRevenue },
      { Metric: "Last Month — COD (INR)", Value: lastMonth.codRevenue },
      { Metric: "Last Month — Total (INR)", Value: lastMonth.total },
    ]);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      chartSheet,
      `${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Revenue`
    );
    XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");
    XLSX.writeFile(wb, `revenue_${activeTab}_report.xlsx`);
  };

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)] flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#6A5E57] uppercase">
            Revenue Analytics
          </p>
          <h2 className="text-base font-bold text-[#252020] mt-0.5">Total Revenue</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FFF7F1] text-[#7E3540] border border-[#E3CFC6]">
            {money(totalRevenue)}
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={chartData.length === 0}
            className="admin-btn-secondary !min-h-[34px] !px-3 !py-1"
          >
            <Download size={13} />
            Export
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Revenue period"
        className="inline-flex items-center rounded-lg border border-[#E3CFC6] bg-[#FFF7F1] p-0.5 mb-4 self-start"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                active ? "bg-[#7E3540] text-white" : "text-[#6A5E57] hover:text-[#7E3540]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Period Subtotal Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A5E57] mb-3 px-0.5">
        <span>{periodLabel}</span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#7E3540]" />
            Prepaid / Non-COD: <strong className="text-[#252020]">{money(totalPrepaid)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C89B94]" />
            COD: <strong className="text-[#252020]">{money(totalCod)}</strong>
          </span>
        </div>
      </div>

      {/* Chart */}
      {chartData.length === 0 ? (
        <div className="h-[210px] flex items-center justify-center rounded-lg bg-[#FAF7F5] border border-[#E3CFC6] text-xs text-[#7A6F68]">
          No revenue data available for this period.
        </div>
      ) : (
        <div className="bg-[#FAF7F5] border border-[#EDE1DB] rounded-lg pt-3 pr-2 pb-1">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={chartData} barCategoryGap="28%" barGap={4} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#EDE1DB" strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6A5E57", fontSize: 11, fontWeight: 500 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={50}
                tick={{ fill: "#6A5E57", fontSize: 10 }}
                tickFormatter={(v) =>
                  v >= 100000
                    ? `₹${(v / 100000).toFixed(0)}L`
                    : v >= 1000
                      ? `₹${(v / 1000).toFixed(0)}k`
                      : `₹${v}`
                }
              />
              <Tooltip content={<RevenueTooltip />} cursor={{ fill: "rgba(126,53,64,0.05)" }} />
              <Bar dataKey="onlineRevenue" fill="#7E3540" radius={[4, 4, 0, 0]} />
              <Bar dataKey="codRevenue" fill="#C89B94" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
