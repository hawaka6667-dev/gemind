import React, { useMemo, useState } from 'react';
import { Flame, Info, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { LoadedFileInfo, QCFilters } from '../types/gmn';
import { DEFAULT_QC_FILTERS, FIREBALL_MAG_THRESHOLD } from '../utils/analytics';

interface QcSidebarProps {
  filters: QCFilters;
  onChange: (next: QCFilters) => void;
  showers: Array<{ code: string; count: number }>;
  totalCount: number;
  filteredCount: number;
  loadedFiles: LoadedFileInfo[];
  onClearDataset: () => void;
}

export function QcSidebar({
  filters,
  onChange,
  showers,
  totalCount,
  filteredCount,
  loadedFiles,
  onClearDataset,
}: QcSidebarProps) {
  const [showerQuery, setShowerQuery] = useState('');
  const [showFovTip, setShowFovTip] = useState(false);

  const hasGem = useMemo(() => showers.some((s) => s.code === 'GEM'), [showers]);
  const hasSporadic = useMemo(() => showers.some((s) => s.code === '...'), [showers]);

  const visibleShowers = useMemo(() => {
    const q = showerQuery.trim().toLowerCase();
    if (!q) return showers;
    return showers.filter((s) => {
      const label = s.code === '...' ? 'sporadic ...' : s.code.toLowerCase();
      return label.includes(q);
    });
  }, [showers, showerQuery]);

  const isDefaultFilters =
    filters.selectedShowers.length === 0 &&
    filters.maxPeakAbsMag === DEFAULT_QC_FILTERS.maxPeakAbsMag &&
    filters.fireballsOnly === DEFAULT_QC_FILTERS.fireballsOnly &&
    filters.requireFullFov === DEFAULT_QC_FILTERS.requireFullFov &&
    filters.minQcDeg === DEFAULT_QC_FILTERS.minQcDeg &&
    filters.maxMedianFitErr === DEFAULT_QC_FILTERS.maxMedianFitErr;

  const retainedPct = totalCount > 0 ? ((filteredCount / totalCount) * 100).toFixed(1) : '0.0';

  const toggleShower = (code: string) => {
    const exists = filters.selectedShowers.includes(code);
    const next = exists
      ? filters.selectedShowers.filter((c) => c !== code)
      : [...filters.selectedShowers, code];
    onChange({ ...filters, selectedShowers: next });
  };

  const selectExclusiveShower = (code: string | null) => {
    if (code === null) {
      onChange({ ...filters, selectedShowers: [] });
    } else {
      onChange({ ...filters, selectedShowers: [code] });
    }
  };

  const isAllSelected = filters.selectedShowers.length === 0;
  const isGemOnly = filters.selectedShowers.length === 1 && filters.selectedShowers[0] === 'GEM';
  const isSporadicOnly =
    filters.selectedShowers.length === 1 && filters.selectedShowers[0] === '...';

  return (
    <aside
      aria-label="Quality Control Filters"
      className="w-full lg:w-[310px] shrink-0 bg-[#111827] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col"
    >
      {/* Live Record Count Header */}
      <div className="p-5 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Quality Control</h2>
          {!isDefaultFilters && (
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_QC_FILTERS })}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        <div className="rounded-lg bg-[#0B0F19] border border-slate-800 px-3.5 py-3">
          <div className="text-xs text-slate-400">Filtered / Total Trajectories</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <div className="font-mono tabular-nums text-lg font-semibold text-slate-50">
              <span data-testid="filtered-count" className="text-emerald-400">
                {filteredCount.toLocaleString()}
              </span>
              <span className="text-slate-500 mx-1.5">/</span>
              <span data-testid="total-count">{totalCount.toLocaleString()}</span>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-400">{retainedPct}%</span>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="p-5 space-y-6 flex-1 overflow-y-auto">
        {/* 1. Meteor Shower (IAU code) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-200">Meteor Shower (IAU code)</label>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {isAllSelected ? 'All' : `${filters.selectedShowers.length} selected`}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => selectExclusiveShower(null)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                isAllSelected
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                  : 'bg-[#0B0F19] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              All
            </button>
            {hasGem && (
              <button
                type="button"
                onClick={() => selectExclusiveShower('GEM')}
                className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  isGemOnly
                    ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                    : 'bg-[#0B0F19] border-slate-800 text-slate-300 hover:border-amber-500/40'
                }`}
              >
                GEM
              </button>
            )}
            {hasSporadic && (
              <button
                type="button"
                onClick={() => selectExclusiveShower('...')}
                className={`px-2.5 py-1.5 text-xs font-mono rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  isSporadicOnly
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                    : 'bg-[#0B0F19] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                ... Sporadic
              </button>
            )}
          </div>

          {showers.length > 6 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={showerQuery}
                onChange={(e) => setShowerQuery(e.target.value)}
                placeholder="Search IAU code..."
                aria-label="Filter IAU shower codes"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#0B0F19] border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          )}

          <div className="max-h-40 overflow-y-auto rounded-md border border-slate-800 bg-[#0B0F19] divide-y divide-slate-800/70">
            {visibleShowers.map((s) => {
              const checked = filters.selectedShowers.includes(s.code);
              return (
                <label
                  key={s.code}
                  className="flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer hover:bg-slate-800/40 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleShower(s.code)}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/40"
                    />
                    <span className="font-mono text-slate-200 truncate">
                      {s.code === '...' ? '... (Sporadic)' : s.code}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 ml-2 shrink-0">
                    {s.count.toLocaleString()}
                  </span>
                </label>
              );
            })}
            {visibleShowers.length === 0 && (
              <div className="px-3 py-2 text-xs text-slate-500">No matching shower codes</div>
            )}
          </div>
        </section>

        {/* 2. Fireball Threshold (Peak AbsMag) */}
        <section className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="qc-max-mag" className="text-xs font-medium text-slate-200">
              Peak AbsMag Threshold
            </label>
            <span className="font-mono tabular-nums text-xs text-amber-400 font-semibold">
              &le;{' '}
              {(filters.fireballsOnly ? FIREBALL_MAG_THRESHOLD : filters.maxPeakAbsMag).toFixed(1)}{' '}
              mag
            </span>
          </div>

          <button
            type="button"
            aria-pressed={filters.fireballsOnly}
            onClick={() => onChange({ ...filters, fireballsOnly: !filters.fireballsOnly })}
            className={`w-full px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              filters.fireballsOnly
                ? 'bg-amber-500/15 border-amber-500/70 text-amber-300'
                : 'bg-[#0B0F19] border-slate-800 text-slate-300 hover:border-amber-500/40'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Flame
                className={`w-3.5 h-3.5 shrink-0 ${
                  filters.fireballsOnly ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
              Fireballs Only (&le; -4.0)
            </span>
            <span className="font-mono text-[11px] shrink-0">
              {filters.fireballsOnly ? 'ON' : 'OFF'}
            </span>
          </button>

          <div className="space-y-1.5">
            <input
              id="qc-max-mag"
              type="range"
              min={-10}
              max={8}
              step={0.1}
              disabled={filters.fireballsOnly}
              value={filters.fireballsOnly ? FIREBALL_MAG_THRESHOLD : filters.maxPeakAbsMag}
              onChange={(e) =>
                onChange({ ...filters, maxPeakAbsMag: Number(e.target.value), fireballsOnly: false })
              }
              className="w-full cursor-pointer disabled:opacity-40"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
              <span>-10.0 (bright)</span>
              <span>-4.0</span>
              <span>+8.0 (faint)</span>
            </div>
          </div>
        </section>

        {/* 3. FOV Completeness */}
        <section className="space-y-2 pt-4 border-t border-slate-800/80">
          <div className="flex items-start justify-between gap-2">
            <label
              htmlFor="qc-full-fov"
              className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer leading-snug"
            >
              <input
                id="qc-full-fov"
                type="checkbox"
                checked={filters.requireFullFov}
                onChange={(e) => onChange({ ...filters, requireFullFov: e.target.checked })}
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/40"
              />
              <span>
                Require Full FOV{' '}
                <span className="font-mono text-slate-400">(Beg &amp; End = True / 1)</span>
              </span>
            </label>
            <button
              type="button"
              aria-label="Explain FOV completeness filter"
              aria-expanded={showFovTip}
              onClick={() => setShowFovTip((prev) => !prev)}
              onMouseEnter={() => setShowFovTip(true)}
              onMouseLeave={() => setShowFovTip(false)}
              className="p-1 text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>

          {showFovTip && (
            <p className="text-[11px] leading-relaxed text-slate-300 bg-[#0B0F19] border border-slate-800 rounded-md px-2.5 py-2">
              Excludes meteors entering or exiting outside camera fields of view to prevent
              truncated peak brightness and altitude bias.
            </p>
          )}
        </section>

        {/* 4. Triangulation Geometry Qc */}
        <section className="space-y-2 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="qc-min-qc" className="text-xs font-medium text-slate-200">
              Min Convergence Qc
            </label>
            <span className="font-mono tabular-nums text-xs text-emerald-400 font-semibold">
              &ge; {filters.minQcDeg.toFixed(1)}°
            </span>
          </div>
          <input
            id="qc-min-qc"
            type="range"
            min={0}
            max={60}
            step={0.5}
            value={filters.minQcDeg}
            onChange={(e) => onChange({ ...filters, minQcDeg: Number(e.target.value) })}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
            <span>0.0°</span>
            <span>15.0° std</span>
            <span>60.0°</span>
          </div>
        </section>

        {/* 5. Astrometric Fit Error */}
        <section className="space-y-2 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="qc-max-fit" className="text-xs font-medium text-slate-200">
              Max MedianFitErr
            </label>
            <span className="font-mono tabular-nums text-xs text-emerald-400 font-semibold">
              &le; {filters.maxMedianFitErr.toFixed(0)}&Prime;
            </span>
          </div>
          <input
            id="qc-max-fit"
            type="range"
            min={5}
            max={300}
            step={5}
            value={filters.maxMedianFitErr}
            onChange={(e) => onChange({ ...filters, maxMedianFitErr: Number(e.target.value) })}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
            <span>5&Prime;</span>
            <span>120&Prime; std</span>
            <span>300&Prime;</span>
          </div>
        </section>

        {/* Loaded Files Inventory */}
        <section className="space-y-2.5 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-300">
              Loaded Files ({loadedFiles.length})
            </h3>
            <button
              type="button"
              onClick={onClearDataset}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Dataset
            </button>
          </div>
          <ul className="space-y-1.5">
            {loadedFiles.map((f, idx) => (
              <li
                key={`${f.fileName}-${idx}`}
                className="text-[11px] bg-[#0B0F19] border border-slate-800/80 rounded-md px-2.5 py-2 space-y-0.5"
              >
                <div className="font-mono text-slate-200 truncate" title={f.fileName}>
                  {f.fileName}
                </div>
                <div className="font-mono tabular-nums text-slate-400">
                  +{f.acceptedRowCount.toLocaleString()} rows
                  {f.duplicateSkippedCount > 0 && ` · ${f.duplicateSkippedCount} dup`}
                  {f.sigmaColumnsRenamed > 0 && ` · ${f.sigmaColumnsRenamed} σ cols`}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
