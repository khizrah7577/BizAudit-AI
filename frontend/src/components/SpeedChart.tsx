import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ms } from '../lib/format'

/** Loaded only when a report with speed data is opened, because the chart library is large. */
export default function SpeedChart({ rows, names }: { rows: Record<string, string | number | null | undefined>[]; names: [string, string] }) {
  return (
    <ResponsiveContainer>
      <BarChart data={rows} barGap={4}>
        <XAxis dataKey="name" stroke="#675f73" fontSize={12} tickLine={false} axisLine={false} interval={0} />
        <YAxis stroke="#675f73" fontSize={12} width={42} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v / 1000} s`} />
        <Tooltip cursor={{ fill: '#e3d9f855' }} formatter={(v) => ms(Number(v))} contentStyle={{ borderRadius: 16, border: '1px solid #e9e0d3', background: '#fffdf9' }} />
        <Legend iconType="circle" />
        <Bar dataKey={names[0]} fill="#6246b8" radius={[8, 8, 3, 3]} maxBarSize={42} />
        <Bar dataKey={names[1]} fill="#ec8a4f" radius={[8, 8, 3, 3]} maxBarSize={42} />
      </BarChart>
    </ResponsiveContainer>
  )
}
