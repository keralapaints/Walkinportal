import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { dShort, num } from '../utils/format';

const AXIS = { stroke: 'rgba(255,255,255,0.35)', fontSize: 12, tickLine: false, axisLine: false };
const GRID = { stroke: 'rgba(255,255,255,0.06)', vertical: false };

function GlassTip({ active, payload, label, labelFmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{labelFmt ? labelFmt(label) : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="chart-tip-row">
          <i style={{ background: p.color || p.payload?.color }} /> {p.name}: <b>{num(p.value)}</b>
        </div>
      ))}
    </div>
  );
}

export function TrendChart({ data }) {
  const fmt = (d) => (d && d.length === 10 ? dShort(d) : d);
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gW" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c8cff" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#7c8cff" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#facc15" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#facc15" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="date" {...AXIS} tickFormatter={fmt} minTickGap={24} />
        <YAxis {...AXIS} allowDecimals={false} />
        <Tooltip content={<GlassTip labelFmt={fmt} />} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(255,255,255,.7)' }} />
        <Area type="monotone" dataKey="walkins" name="Walk-ins" stroke="#7c8cff" strokeWidth={2.5} fill="url(#gW)" />
        <Area type="monotone" dataKey="reviews" name="GMB Reviews" stroke="#facc15" strokeWidth={2} fill="url(#gR)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, valueKey = 'walkins', nameKey = 'name', height = 260 }) {
  const total = data.reduce((a, b) => a + (b[valueKey] || 0), 0);
  return (
    <div className="donut-wrap">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
            {data.map((d, i) => <Cell key={i} fill={d.color || PALETTE[i % PALETTE.length]} />)}
          </Pie>
          <Tooltip content={<GlassTip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center"><b>{num(total)}</b><span>walk-ins</span></div>
    </div>
  );
}

export const PALETTE = ['#7c8cff', '#f472b6', '#38bdf8', '#facc15', '#34d399', '#fb923c', '#a78bfa', '#f87171', '#2dd4bf', '#a3e635'];

export function HBar({ data, dataKey, nameKey = 'name', color = '#7c8cff', height, name }) {
  const h = height || Math.max(180, data.length * 34 + 20);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid {...GRID} horizontal={false} vertical />
        <XAxis type="number" {...AXIS} allowDecimals={false} />
        <YAxis type="category" dataKey={nameKey} {...AXIS} width={140} tick={{ fill: 'rgba(255,255,255,.75)', fontSize: 12 }} />
        <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey={dataKey} name={name || dataKey} radius={[0, 6, 6, 0]} fill={color} barSize={18}>
          {data.map((d, i) => <Cell key={i} fill={d.color || color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GroupedBar({ data, nameKey, bars, height = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={nameKey} {...AXIS} interval={0} tick={{ fill: 'rgba(255,255,255,.6)', fontSize: 11 }} />
        <YAxis {...AXIS} allowDecimals={false} />
        <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={[6, 6, 0, 0]} maxBarSize={28} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ColumnChart({ data, dataKey, nameKey, color = '#7c8cff', height = 220, name }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 6, left: -24, bottom: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={nameKey} {...AXIS} />
        <YAxis {...AXIS} allowDecimals={false} />
        <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey={dataKey} name={name || dataKey} fill={color} radius={[5, 5, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
