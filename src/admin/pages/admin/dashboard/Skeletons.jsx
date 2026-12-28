export const Skeleton = ({ className = "", style = {} }) => (
  <div className={`animate-pulse bg-[#F3E7E1] rounded ${className}`} style={style} />
);

export const StatCardSkeleton = () => (
  <div className="rounded-xl p-4 bg-white border border-[#E3CFC6] animate-pulse">
    <div className="h-3 w-24 bg-[#F3E7E1] rounded mb-3" />
    <div className="h-7 w-28 bg-[#F3E7E1] rounded mb-2" />
    <div className="h-3 w-36 bg-[#F3E7E1] rounded" />
  </div>
);

export const ChartSkeleton = ({ height = "220px" }) => (
  <div className="space-y-3 animate-pulse">
    <div className="flex items-end justify-between gap-2" style={{ height }}>
      {[65, 45, 80, 55, 70, 50].map((pct, i) => (
        <Skeleton key={i} className="w-full" style={{ height: `${pct}%` }} />
      ))}
    </div>
  </div>
);
