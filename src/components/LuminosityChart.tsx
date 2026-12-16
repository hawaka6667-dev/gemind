import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LuminosityBin, PopulationIndexFit } from '../types/gmn';

interface LuminosityChartProps {
  bins: LuminosityBin[];
  fit: PopulationIndexFit | null;
  fitFaintMag: number;
  fitBrightMag: number;
  onChangeFitRange: (faint: number, bright: number) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: LuminosityBin }>;
}

function LuminosityTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const bin = payload[0].payload;
  return (
    <div className="rounded-lg bg-[#0B0F19] border border-slate-700 px-3 py-2.5 text-xs font-mono shadow-lg space-y-1">
      <div className="text-slate-100 font-semibold border-b border-slate-800 pb-1">
        Peak AbsMag {bin.rangeLabel} mag
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Bin count (n):</span>
        <span className={bin.isFireballBin ? 'text-amber-400 font-semibold' : 'text-emerald-400 font-semibold'}>
          {bin.count.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Cumulative N(&le; {bin.binLabel}):</span>
        <span className="text-sky-300">{bin.cumulativeCount.toLocaleString()}</span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">log₁₀ N(&le; M):</span>
        <span className="text-sky-300">
          {bin.log10Cumulative !== null ? bin.log10Cumulative.toFixed(3) : '—'}
        </span>
      </div>
      {bin.fitLog10Cumulative !== null && (
        <div className="flex justify-between gap-4 tabular-nums">
          <span className="text-slate-400">OLS linear fit:</span>
          <span className="text-amber-300">{bin.fitLog10Cumulative.toFixed(3)}</span>
        </div>
      )}
    </div>
  );
}

export function LuminosityChart({
  bins,
  fit,
  fitFaintMag,
  fitBrightMag,
  onChangeFitRange,
}: LuminosityChartProps) {
  const hasAnyData = bins.some((b) => b.count > 0);

  return (
    <section
      id="luminosity"
      aria-label="Luminosity Frequency Distribution and Population Index"
      className="rounded-xl bg-[#111827] border border-slate-800 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-100">
            Luminosity Frequency Distribution &amp; Population Index
          </h2>
          <p className="text-xs text-slate-400">
            0.5 mag bins ordered from faint (+4.0) to bright (-10.0) with cumulative{' '}
            <span className="font-mono text-slate-300">log₁₀ N(&le; M)</span> and OLS regression
            across the completeness regime.
          </p>
        </div>

        {/* Adjustable OLS Completeness Regime + Live Derived Population Index */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 bg-[#0B0F19] border border-slate-800 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-400 whitespace-nowrap">OLS Regime (mag):</span>
            <label htmlFor="fit-faint-input" className="sr-only">
              Completeness faint magnitude bound
            </label>
            <input
              id="fit-faint-input"
              type="number"
              step={0.5}
              min={-9.5}
              max={4.0}
              value={fitFaintMag}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) onChangeFitRange(v, fitBrightMag);
              }}
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-[#111827] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-emerald-400"
            />
            <span className="text-xs text-slate-500">to</span>
            <label htmlFor="fit-bright-input" className="sr-only">
              Completeness bright magnitude bound
            </label>
            <input
              id="fit-bright-input"
              type="number"
              step={0.5}
              min={-10.0}
              max={3.5}
              value={fitBrightMag}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) onChangeFitRange(fitFaintMag, v);
              }}
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-[#111827] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div
            data-testid="luminosity-fit-summary"
            className="flex items-center gap-3.5 bg-[#0B0F19] border border-slate-800 rounded-lg px-3.5 py-2 text-xs font-mono tabular-nums whitespace-nowrap"
          >
            <div>
              <span className="text-slate-400">
                r = 10<sup className="text-[10px]">slope</sup>:{' '}
              </span>
              <span className="text-emerald-400 font-semibold">
                {fit ? fit.r.toFixed(3) : '—'}
              </span>
            </div>
            <span className="text-slate-700" aria-hidden="true">
              ·
            </span>
            <div>
              <span className="text-slate-400">R²: </span>
              <span className="text-amber-300 font-semibold">
                {fit ? fit.rSquared.toFixed(4) : '—'}
              </span>
            </div>
            {fit && (
              <>
                <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <div className="hidden sm:block text-slate-400">
                  slope {fit.slope.toFixed(3)} ({fit.pointsUsed} bins)
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Inline Chart Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-2.5 rounded-xs bg-emerald-500/80 inline-block" />
          Regular meteors (&gt; -4.0 mag)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-2.5 rounded-xs bg-amber-500/90 inline-block" />
          Fireballs (&le; -4.0 mag)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 bg-sky-400 inline-block" />
          Cumulative log₁₀ N(&le; M)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-amber-400 inline-block" />
          OLS linear fit
        </span>
      </div>

      {hasAnyData ? (
        <div className="h-[340px] w-full shrink-0">
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={bins} margin={{ top: 16, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="binLabel"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                interval={1}
                label={{
                  value: 'Peak AbsMag (0.5 mag bins, faint → bright)',
                  position: 'insideBottom',
                  offset: -12,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="count"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Event Count',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 10,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="logCum"
                orientation="right"
                stroke="#38BDF8"
                tick={{ fill: '#7DD3FC', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                domain={['auto', 'auto']}
                label={{
                  value: 'log₁₀ N(≤ M)',
                  angle: 90,
                  position: 'insideRight',
                  offset: 10,
                  fill: '#7DD3FC',
                  fontSize: 11,
                }}
              />
              <Tooltip content={<LuminosityTooltip />} />
              <ReferenceLine
                yAxisId="count"
                x="-4.0"
                stroke="#F59E0B"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                label={{
                  value: 'Fireball (-4.0)',
                  position: 'top',
                  fill: '#FBBF24',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              <Bar yAxisId="count" dataKey="count" maxBarSize={24} radius={[2, 2, 0, 0]}>
                {bins.map((entry) => (
                  <Cell
                    key={entry.binLabel}
                    fill={entry.isFireballBin ? '#F59E0B' : '#10B981'}
                    fillOpacity={entry.isFireballBin ? 0.88 : 0.72}
                  />
                ))}
              </Bar>
              <Line
                yAxisId="logCum"
                type="monotone"
                dataKey="log10Cumulative"
                stroke="#38BDF8"
                strokeWidth={2}
                dot={{ r: 2.5, fill: '#38BDF8', strokeWidth: 0 }}
                activeDot={{ r: 4, fill: '#38BDF8' }}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="logCum"
                type="linear"
                dataKey="fitLog10Cumulative"
                stroke="#F59E0B"
                strokeWidth={2.2}
                strokeDasharray="6 4"
                dot={false}
                activeDot={{ r: 4, fill: '#F59E0B' }}
                connectNulls={true}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
          No trajectories with valid Peak AbsMag in the current filter selection.
        </div>
      )}
    </section>
  );
}
