import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ActivityBin } from '../types/gmn';

interface ActivityChartProps {
  bins: ActivityBin[];
  axisMode: 'solLon' | 'utcHour';
  onChangeAxisMode: (mode: 'solLon' | 'utcHour') => void;
}

interface ActivityTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ActivityBin }>;
  axisMode: 'solLon' | 'utcHour';
}

function ActivityTooltip({ active, payload, axisMode }: ActivityTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const bin = payload[0].payload;
  return (
    <div className="rounded-lg bg-[#0B0F19] border border-slate-700 px-3 py-2.5 text-xs font-mono shadow-lg space-y-1">
      <div className="text-slate-100 font-semibold border-b border-slate-800 pb-1">
        {axisMode === 'solLon' ? `Solar Longitude ${bin.label} (+0.1° bin)` : `${bin.key} UTC`}
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Total meteors:</span>
        <span className="text-emerald-400 font-semibold">{bin.totalCount.toLocaleString()}</span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Fireballs (&le; -4.0):</span>
        <span className="text-amber-400 font-semibold">{bin.fireballCount.toLocaleString()}</span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Fireball share:</span>
        <span className="text-slate-200">{bin.fireballPercent.toFixed(1)}%</span>
      </div>
    </div>
  );
}

export function ActivityChart({ bins, axisMode, onChangeAxisMode }: ActivityChartProps) {
  const peakTotalBin = bins.reduce<ActivityBin | null>(
    (best, cur) => (!best || cur.totalCount > best.totalCount ? cur : best),
    null
  );
  const peakFireballBin = bins.reduce<ActivityBin | null>(
    (best, cur) =>
      cur.fireballCount > 0 && (!best || cur.fireballCount > best.fireballCount) ? cur : best,
    null
  );

  return (
    <section
      id="activity"
      aria-label="Activity Profile by Solar Longitude and UTC Time"
      className="rounded-xl bg-[#111827] border border-slate-800 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-100">
            Activity Profile by Solar Longitude &amp; UTC Time
          </h2>
          <p className="text-xs text-slate-400">
            Dual-axis comparison of total trajectory rate versus bright fireballs (
            <span className="font-mono text-amber-400">&le; -4.0 mag</span>) to inspect peak timing
            and mass-sorting lag.
          </p>
        </div>

        {/* Toggleable X-Axis Control */}
        <div
          role="group"
          aria-label="Activity X-axis mode"
          className="inline-flex items-center p-1 rounded-lg bg-[#0B0F19] border border-slate-800 shrink-0 self-start"
        >
          <button
            type="button"
            onClick={() => onChangeAxisMode('solLon')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              axisMode === 'solLon'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sol lon (0.1°)
          </button>
          <button
            type="button"
            onClick={() => onChangeAxisMode('utcHour')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              axisMode === 'utcHour'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            UTC Hour
          </button>
        </div>
      </div>

      {/* Inline Legend + Peak Readouts */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-400">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-2.5 rounded-xs bg-emerald-500/75 inline-block" />
            Total shower/filtered meteors (left axis)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-amber-400 inline-block" />
            Fireballs &le; -4.0 mag (right axis)
          </span>
        </div>

        {peakTotalBin && (
          <div className="font-mono tabular-nums text-slate-400 flex flex-wrap items-center gap-2">
            <span>
              Total peak:{' '}
              <span className="text-emerald-400">
                {peakTotalBin.label} ({peakTotalBin.totalCount})
              </span>
            </span>
            {peakFireballBin && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Fireball peak:{' '}
                  <span className="text-amber-400">
                    {peakFireballBin.label} ({peakFireballBin.fireballCount})
                  </span>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {bins.length > 0 ? (
        <div className="h-[310px] w-full shrink-0">
          <ResponsiveContainer width="100%" height={310}>
            <ComposedChart data={bins} margin={{ top: 12, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                minTickGap={24}
                label={{
                  value: axisMode === 'solLon' ? 'Solar Longitude (deg, 0.1° bins)' : 'UTC Time (1h bins)',
                  position: 'insideBottom',
                  offset: -12,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="total"
                allowDecimals={false}
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Total Meteors',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 10,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="fireballs"
                orientation="right"
                allowDecimals={false}
                stroke="#F59E0B"
                tick={{ fill: '#FBBF24', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Fireballs (≤ -4.0)',
                  angle: 90,
                  position: 'insideRight',
                  offset: 10,
                  fill: '#FBBF24',
                  fontSize: 11,
                }}
              />
              <Tooltip content={<ActivityTooltip axisMode={axisMode} />} />
              <Bar
                yAxisId="total"
                dataKey="totalCount"
                fill="#10B981"
                fillOpacity={0.62}
                maxBarSize={22}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                yAxisId="fireballs"
                type="monotone"
                dataKey="fireballCount"
                stroke="#F59E0B"
                strokeWidth={2}
                dot={{ r: 3, fill: '#F59E0B', stroke: '#0B0F19', strokeWidth: 1 }}
                activeDot={{ r: 5, fill: '#FBBF24' }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
          No trajectories with valid {axisMode === 'solLon' ? 'Solar Longitude' : 'UTC Time'} in
          the current selection.
        </div>
      )}
    </section>
  );
}
