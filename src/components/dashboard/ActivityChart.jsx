import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ActivityChart({ data }) {
  const hasData = (data || []).some((d) => d.verified + d.rejected + d.pending > 0);

  return (
    <div className="w-full">
      <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap={18}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
          <Tooltip
            cursor={{ fill: "hsl(var(--foreground) / 0.04)" }}
            contentStyle={{
              background: "hsl(var(--popover))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 12,
              fontSize: 12,
              color: "hsl(var(--popover-foreground))",
            }}
            labelStyle={{ color: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
          <Bar dataKey="verified" name="Verified" stackId="a" fill="hsl(var(--chart-3))" radius={[0, 0, 0, 0]} />
          <Bar dataKey="rejected" name="Rejected" stackId="a" fill="hsl(var(--chart-5))" radius={[0, 0, 0, 0]} />
          <Bar dataKey="pending" name="Pending" stackId="a" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
      </div>
      {!hasData && (
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          No verification activity in the last 7 days.
        </p>
      )}
    </div>
  );
}