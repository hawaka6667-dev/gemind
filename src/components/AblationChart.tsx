import { useMemo } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AblationPoint } from '../types/gmn';
import { METEORITE_ALTITUDE_KM } from '../utils/analytics';

interface AblationChartProps {
  points: AblationPoint[];
}

interface CustomPointShapeProps {
  cx?: number;
  cy?: number;
  payload?: AblationPoint;
}

function MagnitudeDot({ cx, cy, payload }: CustomPointShapeProps) {
  if (cx === undefined || cy === undefined || !payload) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={payload.radius}
      fill={payload.color}
      fillOpacity={payload.isFireball ? 0.92 : 0.65}
      stroke={payload.isFireball ? '#0B0F19' : 'none'}
      strokeWidth={payload.isFireball ? 1 : 0}
    />
  );
}

interface AblationTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: AblationPoint }>;
}

function AblationTooltip({ active, payload }: AblationTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-lg bg-[#0B0F19] border border-slate-700 px-3 py-2.5 text-xs font-mono shadow-lg space-y-1 max-w-[260px]">
      <div className="text-slate-100 font-semibold border-b border-slate-800 pb-1 truncate">
        {pt.iauCode} · {pt.utcTime.slice(0, 19) || pt.id}
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Peak AbsMag:</span>
        <span className={pt.isFireball ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
          {pt.peakAbsMag !== null ? `${pt.peakAbsMag.toFixed(2)} mag` : '—'}
        </span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">Vinit:</span>
        <span className="text-slate-200">{pt.vInitKmS.toFixed(2)} km/s</span>
      </div>
      <div className="flex justify-between gap-4 tabular-nums">
        <span className="text-slate-400">HtBeg → HtEnd:</span>
        <span className="text-slate-200">
          {pt.htBegKm !== null ? pt.htBegKm.toFixed(1) : '—'} → {pt.htEndKm.toFixed(1)} km
        </span>
      </div>
      {pt.fParam !== null && (
        <div className="flex justify-between gap-4 tabular-nums">
          <span className="text-slate-400">F param:</span>
          <span className="text-slate-200">{pt.fParam.toFixed(3)}</span>
        </div>
      )}
      {pt.participatingStations && (
        <div className="text-[11px] text-slate-400 truncate pt-0.5">
          Stations: {pt.participatingStations}
        </div>
      )}
    </div>
  );
}

const MAX_RENDER_POINTS = 2500;

export function AblationChart({ points }: AblationChartProps) {
  const { renderedPoints, isSampled, belowThresholdCount } = useMemo(() => {
    const belowCount = points.filter((p) => p.htEndKm <= METEORITE_ALTITUDE_KM).length;
    if (points.length <= MAX_RENDER_POINTS) {
      return { renderedPoints: points, isSampled: false, belowThresholdCount: belowCount };
    }

    // Preserve all fireballs and deep penetrators, stride-sample faint background meteors
    const priority = points.filter((p) => p.isFireball || p.htEndKm <= 55);
    const background = points.filter((p) => !p.isFireball && p.htEndKm > 55);
    const budget = Math.max(200, MAX_RENDER_POINTS - priority.length);
    const step = Math.max(1, Math.ceil(background.length / budget));
    const sampledBg = background.filter((_, idx) => idx % step === 0);

    return {
      renderedPoints: [...sampledBg, ...priority],
      isSampled: true,
      belowThresholdCount: belowCount,
    };
  }, [points]);

  const yDomain = useMemo<[number, number]>(() => {
    if (renderedPoints.length === 0) return [20, 110];
    let minY = METEORITE_ALTITUDE_KM - 8;
    let maxY = 100;
    for (const p of renderedPoints) {
      if (p.htEndKm - 5 < minY) minY = Math.max(0, Math.floor(p.htEndKm - 5));
      if (p.htEndKm + 5 > maxY) maxY = Math.ceil(p.htEndKm + 5);
    }
    return [minY, maxY];
  }, [renderedPoints]);

  return (
    <section
      id="ablation"
      aria-label="Atmospheric Penetration and Ablation Profile"
      className="rounded-xl bg-[#111827] border border-slate-800 p-5 sm:p-6 flex flex-col space-y-4"
    >
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            Atmospheric Penetration &amp; Ablation Profile
          </h2>
          <span className="font-mono tabular-nums text-xs text-slate-400 shrink-0">
            {belowThresholdCount > 0 ? (
              <span className="text-amber-400">{belowThresholdCount} &le; 35 km</span>
            ) : (
              <span>0 &le; 35 km</span>
            )}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Initial velocity <span className="font-mono text-slate-300">Vinit (km/s)</span> vs.
          terminal height <span className="font-mono text-slate-300">HtEnd (km)</span>. Larger,
          warmer markers indicate brighter fireballs.
        </p>
      </div>

      {/* Magnitude Color & Size Scale Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block" />
            &le; -7
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
            -5.5
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            &le; -4
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            -2
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 inline-block" />
            0
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block" />
            &gt; 0 mag
          </span>
        </div>
        {isSampled && (
          <span className="text-slate-500">
            Plotting {renderedPoints.length.toLocaleString()} / {points.length.toLocaleString()}
          </span>
        )}
      </div>

      {renderedPoints.length > 0 ? (
        <div className="w-full h-[320px] shrink-0">
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 14, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="vInitKmS"
                name="Vinit"
                unit=" km/s"
                domain={['auto', 'auto']}
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Initial Velocity Vinit (km/s)',
                  position: 'insideBottom',
                  offset: -12,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <YAxis
                type="number"
                dataKey="htEndKm"
                name="HtEnd"
                unit=" km"
                domain={yDomain}
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Terminal Height HtEnd (km)',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 10,
                  fill: '#94A3B8',
                  fontSize: 11,
                }}
              />
              <Tooltip
                cursor={{ stroke: '#475569', strokeDasharray: '3 3' }}
                content={<AblationTooltip />}
              />
              <ReferenceLine
                y={METEORITE_ALTITUDE_KM}
                stroke="#F59E0B"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={{
                  value: '35 km meteorite / dark-flight threshold',
                  position: 'insideTopRight',
                  fill: '#FBBF24',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              <Scatter
                name="Trajectories"
                data={renderedPoints}
                shape={<MagnitudeDot />}
                isAnimationActive={false}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
          No trajectories with both Vinit and HtEnd in the current selection.
        </div>
      )}
    </section>
  );
}
