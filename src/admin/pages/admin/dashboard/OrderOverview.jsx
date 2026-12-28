import { useState } from "react";
import { Download } from "lucide-react";
import {
  AreaChart,
  Area,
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
  { key: "monthly", label: "Last 6 Months" },
];

const WeeklyTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#252020] text-white rounded-lg px-3 py-2 text-xs shadow-md border border-[#4E4440]">
      <p className="font-semibold text-[#FFF7F1] mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex justify-between gap-4">
          <span className="text-[#E3CFC6]">
            {p.dataKey === "today" ? "This Week Orders" : "Last Week Orders"}:
          </span>
          <span className="font-semibold">{Number(p.value || 0).toLocaleString("en-IN")}</span>
        </p>
      ))}
    </div>
  );
};

const MonthlyTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#252020] text-white rounded-lg px-3 py-2 text-xs shadow-md border border-[#4E4440]">
      <p className="font-semibold text-[#FFF7F1] mb-1">{label}</p>
      <p className="flex justify-between gap-4">
        <span className="text-[#E3CFC6]">Total Orders:</span>
        <span className="font-semibold">{Number(payload[0]?.value || 0).toLocaleString("en-IN")}</span>
      </p>
    </div>
  );
};

export default function OrderOverview() {
  const { loading, data, errors, retrySection } = useDashboard();
  const [activeTab, setActiveTab] = useState("weekly");

  const isLoading = activeTab === "weekly" ? loading.satisfaction : loading.volume;
  const error = activeTab === "weekly" ? errors.satisfaction : errors.volume;
  const retryKey = activeTab === "weekly" ? "satisfaction" : "volume";

  const weeklyPayload = data.satisfaction?.data || data.satisfaction;
  const monthlyPayload = data.volume?.data || data.volume;

  const weeklyData = weeklyPayload?.chartData ?? [];
  const monthlyData = monthlyPayload?.chartData ?? [];

  const thisWeekTotal = weeklyData.reduce((s, d) => s + Number(d.today ?? 0), 0);
  const lastWeekTotal = weeklyData.reduce((s, d) => s + Number(d.lastWeek ?? 0), 0);
  const sixMonthTotal = monthlyData.reduce((s, d) => s + Number(d.totalOrders ?? 0), 0);

  const handleExport = () => {
    const wb = XLSX.utils.book_new();
    if (activeTab === "weekly") {
      const sheet = XLSX.utils.json_to_sheet(
        weeklyData.map((d) => ({
          Day: d.name,
          "This Week Orders": d.today ?? 0,
          "Last Week Orders": d.lastWeek ?? 0,
        }))
      );
      XLSX.utils.book_append_sheet(wb, sheet, "Weekly Orders");
      XLSX.writeFile(wb, "weekly_orders_report.xlsx");
    } else {
      const sheet = XLSX.utils.json_to_sheet(
        monthlyData.map((d) => ({
          Month: d.name,
          "Total Orders": d.totalOrders ?? 0,
        }))
      );
      XLSX.utils.book_append_sheet(wb, sheet, "6-Month Orders");
      XLSX.writeFile(wb, "monthly_orders_report.xlsx");
    }
  };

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
          <h2 className="text-base font-bold text-[#252020]">Order Overview</h2>
          <p className="text-sm text-[#7E3540] mt-2">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => void retrySection(retryKey)}
          className="admin-btn-secondary self-start !min-h-[34px] !px-3 !py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const activeData = activeTab === "weekly" ? weeklyData : monthlyData;

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-[#E3CFC6] shadow-[0_2px_10px_rgba(65,35,35,0.04)] flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#6A5E57] uppercase">
            Order Volume Analytics
          </p>
          <h2 className="text-base font-bold text-[#252020] mt-0.5">Order Overview</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FFF7F1] text-[#7E3540] border border-[#E3CFC6]">
            {activeTab === "weekly"
              ? `${thisWeekTotal.toLocaleString("en-IN")} this week`
              : `${sixMonthTotal.toLocaleString("en-IN")} orders`}
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={activeData.length === 0}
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
        aria-label="Order overview period"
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

      {/* Period Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A5E57] mb-3 px-0.5">
        <span>{activeTab === "weekly" ? "Current vs Previous Week" : "Monthly Order Volume (Last 6 Months)"}</span>
        {activeTab === "weekly" ? (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#7E3540]" />
              This Week: <strong className="text-[#252020]">{thisWeekTotal.toLocaleString("en-IN")}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#C89B94]" />
              Last Week: <strong className="text-[#252020]">{lastWeekTotal.toLocaleString("en-IN")}</strong>
            </span>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#7E3540]" />
            Total Orders: <strong className="text-[#252020]">{sixMonthTotal.toLocaleString("en-IN")}</strong>
          </span>
        )}
      </div>

      {/* Chart */}
      {activeData.length === 0 ? (
        <div className="h-[210px] flex items-center justify-center rounded-lg bg-[#FAF7F5] border border-[#E3CFC6] text-xs text-[#7A6F68]">
          No order volume data available for this period.
        </div>
      ) : (
        <div className="bg-[#FAF7F5] border border-[#EDE1DB] rounded-lg pt-3 pr-2 pb-1">
          <ResponsiveContainer width="100%" height={210}>
            {activeTab === "weekly" ? (
              <AreaChart data={weeklyData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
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
                  allowDecimals={false}
                  tick={{ fill: "#6A5E57", fontSize: 10 }}
                />
                <Tooltip content={<WeeklyTooltip />} />
                <Area
                  type="monotone"
                  dataKey="lastWeek"
                  stroke="#C89B94"
                  strokeWidth={2}
                  fill="#FAECE0"
                  fillOpacity={0.55}
                />
                <Area
                  type="monotone"
                  dataKey="today"
                  stroke="#7E3540"
                  strokeWidth={2}
                  fill="#7E3540"
                  fillOpacity={0.14}
                />
              </AreaChart>
            ) : (
              <BarChart data={monthlyData} barCategoryGap="32%" margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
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
                  allowDecimals={false}
                  tick={{ fill: "#6A5E57", fontSize: 10 }}
                />
                <Tooltip content={<MonthlyTooltip />} cursor={{ fill: "rgba(126,53,64,0.05)" }} />
                <Bar dataKey="totalOrders" fill="#7E3540" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
