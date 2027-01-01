"use client";

import { useState } from "react";
import { TrendingUp, Calendar, BarChart2 } from "lucide-react";

interface ChartDataPoint {
  label: string;
  amount: number;
}

interface DashboardChartsClientProps {
  dailyData: ChartDataPoint[];
  weeklyData: ChartDataPoint[];
  monthlyData: ChartDataPoint[];
}

export default function DashboardChartsClient({
  dailyData,
  weeklyData,
  monthlyData
}: DashboardChartsClientProps) {
  const [activeTab, setActiveTab] = useState<"daily" | "weekly" | "monthly">("daily");
  const [hoveredPoint, setHoveredPoint] = useState<{ index: number; x: number; y: number; label: string; amount: number } | null>(null);

  const getActiveData = () => {
    switch (activeTab) {
      case "weekly":
        return weeklyData;
      case "monthly":
        return monthlyData;
      case "daily":
      default:
        return dailyData;
    }
  };

  const currentData = getActiveData();
  const maxVal = Math.max(...currentData.map(d => d.amount), 1); // Avoid division by 0

  // Chart configuration
  const width = 600;
  const height = 240;
  const paddingX = 50;
  const paddingY = 30;

  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;

  // Calculate coordinates for points
  const points = currentData.map((d, index) => {
    const x = paddingX + (index / (currentData.length - 1 || 1)) * chartWidth;
    const y = paddingY + chartHeight - (d.amount / maxVal) * chartHeight;
    return { x, y, label: d.label, amount: d.amount };
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(val);
  };

  // Generate SVG Line & Area paths
  const linePath = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, "");

  const areaPath = points.length > 0 
    ? `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`
    : "";

  return (
    <div className="bg-surface rounded-hero p-6 border border-line  flex flex-col gap-6">
      {/* Title and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-tile bg-brand-soft flex items-center justify-center text-brand-strong">
              <TrendingUp size={18} />
            </div>
            <h3 className="font-extrabold text-ink text-lg">Tren Omzet</h3>
          </div>
          <p className="text-muted text-sm mt-1">Grafik omzet terverifikasi per hari, minggu, dan bulan (WIB).</p>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-page p-1.5 rounded-card border border-line self-start sm:self-auto ">
          {[
            { id: "daily", label: "Harian", icon: Calendar },
            { id: "weekly", label: "Mingguan", icon: BarChart2 },
            { id: "monthly", label: "Bulanan", icon: TrendingUp }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as typeof activeTab);
                setHoveredPoint(null);
              }}
              className={`min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-tile text-sm font-bold transition-colors duration-300 ${
                activeTab === tab.id
                  ? "bg-brand text-white"
                  : "text-muted hover:text-ink"
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
        >

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
            const y = paddingY + chartHeight * ratio;
            const gridVal = maxVal * (1 - ratio);
            return (
              <g key={i} className="opacity-40">
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="#D7E4D8"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingX - 10}
                  y={y + 4}
                  fill="#4E6155"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="end"
                >
                  {gridVal >= 1000000 
                    ? `${(gridVal / 1000000).toFixed(1)}M` 
                    : gridVal >= 1000 
                    ? `${(gridVal / 1000).toFixed(0)}k` 
                    : gridVal.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Render Area Chart for Daily and Monthly */}
          {activeTab !== "weekly" && (
            <>
              {/* Area Fill */}
              <path
                d={areaPath}
                fill="#D9F2DF" fillOpacity="0.65"
                className="transition-colors duration-500 ease-in-out"
              />
              {/* Line Stroke */}
              <path
                d={linePath}
                fill="none"
                stroke={activeTab === "daily" ? "#0B7A3E" : "#095C2F"}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-colors duration-500 ease-in-out"
              />
              {/* Interaction points */}
              {points.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r={hoveredPoint?.index === idx ? "7" : "4"}
                  fill={activeTab === "daily" ? "#0B7A3E" : "#095C2F"}
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="transition-colors duration-150 cursor-pointer "
                  onMouseEnter={() => setHoveredPoint({ index: idx, x: p.x, y: p.y, label: p.label, amount: p.amount })}
                  onMouseLeave={() => setHoveredPoint(null)}
                />
              ))}
            </>
          )}

          {/* Render Bar Chart for Weekly */}
          {activeTab === "weekly" && (
            <g>
              {points.map((p, idx) => {
                const barWidth = Math.min(32, chartWidth / (points.length * 1.8));
                const barHeight = chartHeight - (p.y - paddingY);
                const x = p.x - barWidth / 2;
                return (
                  <g key={idx} className="group">
                    <rect
                      x={x}
                      y={p.y}
                      width={barWidth}
                      height={Math.max(barHeight, 2)}
                      rx="6"
                      fill="#0B7A3E"
                      className="transition-colors duration-300 cursor-pointer origin-bottom hover:brightness-110"
                      onMouseEnter={() => setHoveredPoint({ index: idx, x: p.x, y: p.y, label: p.label, amount: p.amount })}
                      onMouseLeave={() => setHoveredPoint(null)}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* X Axis Labels */}
          {points.map((p, idx) => (
            <text
              key={idx}
              x={p.x}
              y={height - paddingY + 16}
              fill="#4E6155"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              {p.label}
            </text>
          ))}
        </svg>

        {/* Hover Tooltip HTML representation for absolute accuracy */}
        {hoveredPoint && (
          <div
            className="absolute bg-ink text-white p-3 rounded-card  pointer-events-none z-10 flex flex-col border border-white/10 text-[13px] transition-colors duration-150"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100 - 25}%`,
              transform: "translate(-50%, -100%)",
            }}
          >
            <span className="text-white/75 font-bold uppercase text-[13px] tracking-wider mb-0.5">{hoveredPoint.label}</span>
            <span className="font-extrabold text-sm text-white">{formatCurrency(hoveredPoint.amount)}</span>
            {/* Tooltip arrow */}
            <div className="absolute left-1/2 bottom-0 w-2.5 h-2.5 bg-ink border-r border-b border-white/10 transform -translate-x-1/2 translate-y-1/2 rotate-45" />
          </div>
        )}
      </div>
    </div>
  );
}

