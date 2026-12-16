import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FParamBin } from '../types/gmn';

interface FParamChartProps {
  bins: FParamBin[];
  regularMedian: number | null;
  fireballMedian: number | null;
  regularTotal: number;
  fireballTotal: number;
}

interface FParamTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: FParamBin }>;
}

function FParamTooltip({ active, payload }: FParamTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const bin = payload[0].payload;
  return (
    <div className="rounded-lg bg-[#0B0F19] border border-slate-700 px-3 py-2.5 text-xs font-mono shadow-lg space-y-1">
      <div className="text-slate-100 font-semibold border-b border-slate-800 pb-1">
        F param [{bin.binStart.toFixed(2)}, {bin.binEnd.toFixed(2)})
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Regular (&gt; -4.0):</span>
        <span className="text-emerald-400 font-semibold">
          {bin.regularCount.toLocaleString()} ({bin.regularPct.toFixed(1)}%)
        </span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Fireballs (&le; -4.0):</span>
        <span className="text-amber-400 font-semibold">
          {bin.fireballCount.toLocaleString()} ({bin.fireballPct.toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}

export function FParamChart({
  bins,
  regularMedian,
  fireballMedian,
  regularTotal,
  fireballTotal,
}: FParamChartProps) {
  const [scaleMode, setScaleMode] = useState<'pct' | 'count'>('pct');
  const hasAnyData = regularTotal + fireballTotal > 0;

  return (
    <section
      aria-label="Light-Curve Skewness F Parameter Distribution"
      className="rounded-xl bg-[#111827] border border-slate-800 p-5 sm:p-6 flex flex-col space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-100">
            Light-Curve Skewness (F param) Distribution
          </h2>
          <p className="text-xs text-slate-400">
            Compares regular meteors vs. fireballs (<span className="font-mono">&le; -4.0 mag</span>
            ) across fragile dustballs (<span className="font-mono">F &lt; 0.5</span>) and dense
            meteoroids (<span className="font-mono">F &gt; 0.5</span>).
          </p>
        </div>

        <div
          role="group"
          aria-label="F param histogram scale"
          className="inline-flex items-center p-1 rounded-lg bg-[#0B0F19] border border-slate-800 shrink-0 self-start"
        >
          <button
            type="button"
            onClick={() => setScaleMode('pct')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              scaleMode === 'pct'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Share %
          </button>
          <button
            type="button"
            onClick={() => setScaleMode('count')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              scaleMode === 'count'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Count
          </button>
        </div>
      </div>

      {/* Inline Legend & Median Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-400">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-2.5 rounded-xs bg-emerald-500/80 inline-block" />
            Regular (n={regularTotal.toLocaleString()})
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-2.5 rounded-xs bg-amber-500/90 inline-block" />
            Fireballs (n={fireballTotal.toLocaleString()})
          </span>
        </div>

        <div className="font-mono tabular-nums text-[11px] text-slate-400 flex items-center gap-2">
          <span>
            Med F reg:{' '}
            <span className="text-emerald-400">
              {regularMedian !== null ? regularMedian.toFixed(3) : '—'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Med F fb:{' '}
            <span className="text-amber-400">
              {fireballMedian !== null ? fireballMedian.toFixed(3) : '—'}
            </span>
          </span>
        </div>
      </div>

      {hasAnyData ? (
        <div className="w-full h-[320px] shrink-0">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={bins} margin={{ top: 14, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                interval={1}
                label={{
                  value: 'F param (0.00 fragile dustballs → 1.00 dense meteoroids)',
                  position: 'insideBottom',
                  offset: -12,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: scaleMode === 'pct' ? 'Group Share (%)' : 'Event Count',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 10,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <Tooltip content={<FParamTooltip />} />
              <ReferenceLine
                x="0.50"
                stroke="#94A3B8"
                strokeDasharray="4 4"
                strokeWidth={1.25}
                label={{
                  value: 'F = 0.50',
                  position: 'top',
                  fill: '#CBD5E1',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              <Bar
                dataKey={scaleMode === 'pct' ? 'regularPct' : 'regularCount'}
                name="Regular Meteors"
                fill="#10B981"
                fillOpacity={0.75}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey={scaleMode === 'pct' ? 'fireballPct' : 'fireballCount'}
                name="Fireballs (≤ -4.0)"
                fill="#F59E0B"
                fillOpacity={0.9}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
          No trajectories with valid F param values in [0.0, 1.0] in the current selection.
        </div>
      )}
    </section>
  );
}
