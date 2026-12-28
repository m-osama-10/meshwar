"use client";
/** Revenue + orders line chart (Recharts). */
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

export function SalesChart({ data, locale }: { data: { day: string; revenue: number; orders: number }[]; locale: string }) {
  const fmt = (v: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(v);
  return (
    <div className="h-64 w-full" dir="ltr" data-testid="sales-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5267E8" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#5267E8" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
          <XAxis
            dataKey="day"
            tickFormatter={(v: string) => v.slice(5)}
            tick={{ fontSize: 11, fill: "#9a9ba1" }}
            axisLine={false} tickLine={false}
            minTickGap={24}
          />
          <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#9a9ba1" }} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            formatter={(value: number, name) => [name === "revenue" ? `${fmt(value)} EGP` : value, name === "revenue" ? "Revenue" : "Orders"]}
            contentStyle={{ borderRadius: 12, border: "1px solid #eee", fontSize: 12 }}
          />
          <Area type="monotone" dataKey="revenue" stroke="#5267E8" strokeWidth={2} fill="url(#revFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
