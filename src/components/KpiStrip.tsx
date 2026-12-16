import type { DatasetKPIs } from '../types/gmn';
import { METEORITE_ALTITUDE_KM } from '../utils/analytics';

interface KpiStripProps {
  kpis: DatasetKPIs;
  totalLoaded: number;
}

export function KpiStrip({ kpis, totalLoaded }: KpiStripProps) {
  const { brightestEvent, deepestEvent, populationIndex } = kpis;
  const isMeteoriteCandidate =
    deepestEvent?.htEndKm !== null &&
    deepestEvent?.htEndKm !== undefined &&
    deepestEvent.htEndKm <= METEORITE_ALTITUDE_KM;

  return (
    <section
      id="overview"
      aria-label="Key Trajectory Metrics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4"
    >
      {/* 1. Total Valid Trajectories */}
      <div className="rounded-lg bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between min-h-[112px]">
        <span className="text-xs font-medium text-slate-400">Valid Trajectories</span>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span
            data-testid="kpi-total-valid"
            className="text-2xl font-mono font-semibold tabular-nums text-slate-50"
          >
            {kpis.totalValid.toLocaleString()}
          </span>
          <span className="text-xs font-mono text-slate-400">events</span>
        </div>
        <div className="mt-2 text-[11px] font-mono tabular-nums text-slate-400 truncate">
          of {totalLoaded.toLocaleString()} loaded
        </div>
      </div>

      {/* 2. Fireball Count & Ratio */}
      <div className="rounded-lg bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between min-h-[112px]">
        <span className="text-xs font-medium text-slate-400">Fireballs (&le; -4.0 mag)</span>
        <div className="mt-2 flex items-baseline gap-2">
          <span
            data-testid="kpi-fireball-count"
            className="text-2xl font-mono font-semibold tabular-nums text-amber-400"
          >
            {kpis.fireballCount.toLocaleString()}
          </span>
          <span className="text-xs font-mono tabular-nums text-amber-300/90">
            {kpis.fireballRatioPct.toFixed(2)}%
          </span>
        </div>
        <div className="mt-2 text-[11px] text-slate-400">
          {kpis.fireballCount > 0 ? 'IAU fireball fraction' : 'None in active filter'}
        </div>
      </div>

      {/* 3. Brightest Event */}
      <div className="rounded-lg bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between min-h-[112px]">
        <span className="text-xs font-medium text-slate-400">Brightest Event</span>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl font-mono font-semibold tabular-nums text-amber-400">
            {brightestEvent?.peakAbsMag !== null && brightestEvent?.peakAbsMag !== undefined
              ? brightestEvent.peakAbsMag.toFixed(2)
              : '—'}
          </span>
          {brightestEvent?.peakAbsMag !== null && brightestEvent?.peakAbsMag !== undefined && (
            <span className="text-xs font-mono text-slate-400">mag</span>
          )}
        </div>
        <div
          className="mt-2 space-y-0.5 text-[11px] font-mono tabular-nums text-slate-400"
          title={
            brightestEvent
              ? `${brightestEvent.utcTime} · ${brightestEvent.participatingStations}`
              : undefined
          }
        >
          {brightestEvent ? (
            <>
              <div className="truncate text-slate-300">{brightestEvent.utcTime.slice(0, 19)}</div>
              <div className="truncate text-slate-400">
                {brightestEvent.participatingStations || 'Stations N/A'}
              </div>
            </>
          ) : (
            <div>No events</div>
          )}
        </div>
      </div>

      {/* 4. Deepest Penetration */}
      <div className="rounded-lg bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between min-h-[112px]">
        <span className="text-xs font-medium text-slate-400">Deepest Penetration</span>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span
            className={`text-2xl font-mono font-semibold tabular-nums ${
              isMeteoriteCandidate ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {deepestEvent?.htEndKm !== null && deepestEvent?.htEndKm !== undefined
              ? deepestEvent.htEndKm.toFixed(1)
              : '—'}
          </span>
          {deepestEvent?.htEndKm !== null && deepestEvent?.htEndKm !== undefined && (
            <span className="text-xs font-mono text-slate-400">km</span>
          )}
        </div>
        <div className="mt-2 space-y-0.5 text-[11px] font-mono tabular-nums text-slate-400">
          {deepestEvent ? (
            <>
              <div className="truncate text-slate-300">
                Vinit{' '}
                {deepestEvent.vInitKmS !== null ? `${deepestEvent.vInitKmS.toFixed(1)} km/s` : '—'}
              </div>
              <div className={`truncate ${isMeteoriteCandidate ? 'text-amber-400' : 'text-slate-400'}`}>
                {isMeteoriteCandidate ? '≤ 35 km dark-flight' : 'Above 35 km threshold'}
              </div>
            </>
          ) : (
            <div>No events</div>
          )}
        </div>
      </div>

      {/* 5. Estimated Population Index r */}
      <div className="rounded-lg bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between min-h-[112px]">
        <span className="text-xs font-medium text-slate-400">Population Index (r)</span>
        <div className="mt-2 flex items-baseline gap-2">
          <span
            data-testid="kpi-pop-index"
            className="text-2xl font-mono font-semibold tabular-nums text-emerald-400"
          >
            {populationIndex ? populationIndex.r.toFixed(2) : '—'}
          </span>
          {populationIndex && (
            <span className="text-xs font-mono tabular-nums text-slate-400">
              R² = {populationIndex.rSquared.toFixed(3)}
            </span>
          )}
        </div>
        <div className="mt-2 text-[11px] font-mono tabular-nums text-slate-400 truncate">
          {populationIndex
            ? `OLS [${populationIndex.faintBound.toFixed(1)}, ${populationIndex.brightBound.toFixed(1)}] mag`
            : 'Insufficient bins for fit'}
        </div>
      </div>
    </section>
  );
}
