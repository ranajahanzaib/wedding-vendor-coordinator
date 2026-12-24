"use client";
import { Cell, Pie, PieChart } from "recharts";
export default function BudgetChart({
  committed,
  estimated,
  budget,
}: {
  committed: number;
  estimated: number;
  budget: number;
}) {
  const parts = [
    { name: "Committed", value: Math.max(0, committed), color: "#c9ac76" },
    {
      name: "Estimated",
      value: Math.max(0, estimated - committed),
      color: "#819783",
    },
    {
      name: "Unallocated",
      value: Math.max(0, budget - estimated),
      color: "#303331",
    },
  ];
  return (
    <div
      className="donut chartdonut"
      role="img"
      aria-label={
        budget
          ? "Estimated spending is " +
            Math.round((estimated / budget) * 100) +
            " percent of budget"
          : "No budget set"
      }
    >
      <PieChart width={130} height={130} accessibilityLayer={false}>
        <Pie
          data={parts}
          dataKey="value"
          cx="50%"
          cy="50%"
          innerRadius={49}
          outerRadius={65}
          startAngle={90}
          endAngle={-270}
          isAnimationActive={false}
        >
          {parts.map((p) => (
            <Cell key={p.name} fill={p.color} />
          ))}
        </Pie>
      </PieChart>
      <div>
        <strong>{budget ? Math.round((estimated / budget) * 100) : 0}%</strong>
        <small>of budget</small>
      </div>
    </div>
  );
}
