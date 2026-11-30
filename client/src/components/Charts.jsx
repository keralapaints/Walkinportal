import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { dShort, num } from '../utils/format';
import useIsMobile from './useIsMobile';

const AXIS = { stroke: 'rgba(255,255,255,0.35)', fontSize: 11, tickLine: false, axisLine: false };
const GRID = { stroke: 'rgba(255,255,255,0.06)', vertical: false };
const LEGEND = { fontSize: 12, color: 'rgba(255,255,255,.7)' };

export const PALETTE = ['#7c8cff', '#f472b6', '#38bdf8', '#facc15', '#34d399', '#fb923c', '#a78bfa', '#f87171', '#2dd4bf', '#a3e635'];

const short = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s);

function GlassTip({ active, payload, label, labelFmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{labelFmt ? labelFmt(label) : label || payload[0]?.payload?.name}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="chart-tip-row">
          <i style={{ background: p.color || p.payload?.color }} /> {p.name}: <b>{num(p.value)}</b>
        </div>
      ))}
    </div>
  );
}

export function TrendChart({ data }) {
  const mobile = useIsMobile();
  const fmt = (d) => (d && d.length === 10 ? dShort(d) : d);
  return (
    <ResponsiveContainer width="100%" height={mobile ? 220 : 280}>
      <AreaChart data={data} margin={{ top: 10, right: 6, left: mobile ? -28 : -18, bottom: 0 }}>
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
        <XAxis dataKey="date" {...AXIS} tickFormatter={fmt} minTickGap={mobile ? 36 : 24} />
        <YAxis {...AXIS} allowDecimals={false} />
        <Tooltip content={<GlassTip labelFmt={fmt} />} />
        <Legend wrapperStyle={LEGEND} iconSize={10} />
        <Area type="monotone" dataKey="walkins" name="Walk-ins" stroke="#7c8cff" strokeWidth={2.5} fill="url(#gW)" />
        <Area type="monotone" dataKey="reviews" name="GMB Reviews" stroke="#facc15" strokeWidth={2} fill="url(#gR)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, valueKey = 'walkins', nameKey = 'name' }) {
  const mobile = useIsMobile();
  const total = data.reduce((a, b) => a + (b[valueKey] || 0), 0);
  return (
    <div className="donut-wrap">
      <ResponsiveContainer width="100%" height={mobile ? 220 : 260}>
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

/** Horizontal bars – good for long names and many items (outlets, purposes) */
export function HBar({ data, dataKey, nameKey = 'name', color = '#7c8cff', name }) {
  const mobile = useIsMobile();
  const labelW = mobile ? 96 : 150;
  const h = Math.max(160, data.length * (mobile ? 30 : 34) + 24);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 14, left: 0, bottom: 0 }}>
        <CartesianGrid {...GRID} horizontal={false} vertical />
        <XAxis type="number" {...AXIS} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey={nameKey}
          {...AXIS}
          width={labelW}
          interval={0}
          tick={{ fill: 'rgba(255,255,255,.75)', fontSize: mobile ? 11 : 12 }}
          tickFormatter={(v) => short(v, mobile ? 13 : 22)}
        />
        <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey={dataKey} name={name || dataKey} radius={[0, 6, 6, 0]} fill={color} barSize={mobile ? 14 : 18}>
          {data.map((d, i) => <Cell key={i} fill={d.color || color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Grouped columns per outlet. With many outlets the chart becomes horizontally
 * scrollable instead of squeezing labels together.
 */
export function GroupedBar({ data, nameKey, bars, height }) {
  const mobile = useIsMobile();
  const perItem = mobile ? 70 : 64;
  const minWidth = data.length * perItem;
  const tilt = data.length > (mobile ? 4 : 10);
  return (
    <div className="chart-scroll">
      <div style={{ minWidth, width: '100%' }}>
        <ResponsiveContainer width="100%" height={height || (mobile ? 260 : 320)}>
          <BarChart data={data} margin={{ top: 10, right: 8, left: mobile ? -26 : -16, bottom: tilt ? 30 : 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis
              dataKey={nameKey}
              {...AXIS}
              interval={0}
              angle={tilt ? -35 : 0}
              textAnchor={tilt ? 'end' : 'middle'}
              height={tilt ? 50 : 30}
              tick={{ fill: 'rgba(255,255,255,.65)', fontSize: 11 }}
              tickFormatter={(v) => short(v, 12)}
            />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Legend wrapperStyle={LEGEND} iconSize={10} verticalAlign="top" height={30} />
            {bars.map((b) => (
              <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={[5, 5, 0, 0]} maxBarSize={24} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ColumnChart({ data, dataKey, nameKey, color = '#7c8cff', name }) {
  const mobile = useIsMobile();
  return (
    <ResponsiveContainer width="100%" height={mobile ? 190 : 220}>
      <BarChart data={data} margin={{ top: 10, right: 4, left: mobile ? -30 : -24, bottom: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={nameKey} {...AXIS} interval={mobile && data.length > 8 ? 1 : 0} />
        <YAxis {...AXIS} allowDecimals={false} />
        <Tooltip content={<GlassTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey={dataKey} name={name || dataKey} fill={color} radius={[5, 5, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}