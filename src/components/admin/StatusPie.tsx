"use client";
/** Orders-by-status pie chart (Recharts). */
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

const COLORS: Record<string, string> = {
  pending: "#D8C3A5",
  confirmed: "#5267E8",
  processing: "#7c8bf0",
  shipped: "#9a9ba1",
  delivered: "#C8DC85",
  cancelled: "#F0785B",
  returned: "#6b6c71",
};

export function StatusPie({ data }: { data: { status: string; count: number; label: string }[] }) {
  const items = data.filter((d) => d.count > 0);
  if (!items.length) return <p className="py-10 text-center text-sm text-charcoal-400">—</p>;
  return (
    <div className="h-64 w-full" dir="ltr" data-testid="status-pie">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={items} dataKey="count" nameKey="label" innerRadius={45} outerRadius={80} paddingAngle={3}>
            {items.map((d) => (
              <Cell key={d.status} fill={COLORS[d.status] ?? "#9a9ba1"} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eee", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
