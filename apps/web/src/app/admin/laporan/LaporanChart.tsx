"use client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";

export type LaporanChartPoint = { date: string; pesanan: number; pendapatan: number };

export default function LaporanChart({ chartData }: { chartData: LaporanChartPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D7E4D8" />
        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#4E6155' }} dy={10} />
        <YAxis yAxisId="left" orientation="left" stroke="#0B7A3E" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#4E6155' }} tickFormatter={(val) => `Rp ${val / 1000}k`} />
        <YAxis yAxisId="right" orientation="right" stroke="#063B24" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#4E6155' }} />
        <Tooltip cursor={{ fill: '#EEFAF0' }} contentStyle={{ borderRadius: '12px', border: '1px solid #D7E4D8' }} formatter={(value, name) => (name === 'Pendapatan' ? [`Rp ${Number(value).toLocaleString('id-ID')}`, name] : [value, name])} />
        <Legend wrapperStyle={{ paddingTop: '20px' }} />
        <Bar yAxisId="left" dataKey="pendapatan" name="Pendapatan" fill="#0B7A3E" radius={[6, 6, 0, 0]} maxBarSize={50} />
        <Bar yAxisId="right" dataKey="pesanan" name="Jml Pesanan" fill="#063B24" radius={[6, 6, 0, 0]} maxBarSize={50} />
      </BarChart>
    </ResponsiveContainer>
  );
}
