import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import type { MeteorTrajectory, SortColumn, SortConfig } from '../types/gmn';
import {
  buildFilteredCsv,
  FIREBALL_MAG_THRESHOLD,
  METEORITE_ALTITUDE_KM,
  sortTrajectories,
} from '../utils/analytics';

interface TrajectoryTableProps {
  trajectories: MeteorTrajectory[];
}

const COLUMNS: Array<{ key: SortColumn; label: string; align: 'left' | 'right' }> = [
  { key: 'utcTime', label: 'Beginning UTC Time', align: 'left' },
  { key: 'iauCode', label: 'IAU code', align: 'left' },
  { key: 'peakAbsMag', label: 'Peak AbsMag', align: 'right' },
  { key: 'vGeoKmS', label: 'Vgeo (km/s)', align: 'right' },
  { key: 'htBegKm', label: 'HtBeg (km)', align: 'right' },
  { key: 'htEndKm', label: 'HtEnd (km)', align: 'right' },
  { key: 'fParam', label: 'F param', align: 'right' },
  { key: 'qcDeg', label: 'Qc (deg)', align: 'right' },
  { key: 'participatingStations', label: 'Participating stations', align: 'left' },
];

export function TrajectoryTable({ trajectories }: TrajectoryTableProps) {
  const [sort, setSort] = useState<SortConfig>({ column: 'peakAbsMag', direction: 'asc' });
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const searched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trajectories;
    return trajectories.filter(
      (t) =>
        t.utcTime.toLowerCase().includes(q) ||
        t.iauCode.toLowerCase().includes(q) ||
        t.participatingStations.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
    );
  }, [trajectories, searchQuery]);

  const sorted = useMemo(() => sortTrajectories(searched, sort), [searched, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [trajectories.length, searchQuery, pageSize]);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safePage, pageSize]);

  const toggleSort = (col: SortColumn) => {
    setSort((prev) => {
      if (prev.column === col) {
        return { column: col, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { column: col, direction: 'asc' };
    });
  };

  const handleDownloadCsv = () => {
    const csv = buildFilteredCsv(sorted);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `gmn_filtered_trajectories_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="events"
      aria-label="Filtered Trajectory Events Table"
      className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden"
    >
      {/* Toolbar */}
      <div className="p-5 sm:px-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-100">Filtered Trajectory Catalog</h2>
          <p className="text-xs font-mono tabular-nums text-slate-400">
            Showing {sorted.length.toLocaleString()} matching event
            {sorted.length === 1 ? '' : 's'}
            {searchQuery.trim() ? ` (filtered from ${trajectories.length.toLocaleString()})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search station, UTC, ID..."
              aria-label="Search filtered trajectory catalog"
              className="pl-8 pr-3 py-1.5 text-xs bg-[#0B0F19] border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 w-52"
            />
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="bg-[#0B0F19] border border-slate-800 rounded-lg px-2 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500/60"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>

          <button
            type="button"
            disabled={sorted.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            Download Filtered CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0B0F19]/80 text-xs text-slate-400">
              {COLUMNS.map((col) => {
                const isActive = sort.column === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-3 py-3 font-medium whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-slate-100 transition-colors cursor-pointer ${
                        isActive ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      <span>{col.label}</span>
                      {isActive ? (
                        sort.direction === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-50" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs font-mono tabular-nums">
            {pageRows.map((row) => {
              const isFireball =
                row.peakAbsMag !== null && row.peakAbsMag <= FIREBALL_MAG_THRESHOLD;
              const isDeep = row.htEndKm !== null && row.htEndKm <= METEORITE_ALTITUDE_KM;
              return (
                <tr
                  key={row.id}
                  className="hover:bg-slate-800/35 transition-colors text-slate-200"
                >
                  <td
                    className="px-3 py-2.5 whitespace-nowrap text-slate-300"
                    title={row.utcTime}
                  >
                    {row.utcTime ? row.utcTime.slice(0, 19) : '—'}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={row.iauCode === 'GEM' ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
                      {row.iauCode}
                    </span>
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right whitespace-nowrap ${
                      isFireball ? 'text-amber-400 font-semibold' : 'text-slate-200'
                    }`}
                  >
                    {row.peakAbsMag !== null ? row.peakAbsMag.toFixed(2) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-slate-300">
                    {row.vGeoKmS !== null ? row.vGeoKmS.toFixed(2) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-slate-300">
                    {row.htBegKm !== null ? row.htBegKm.toFixed(2) : '—'}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right whitespace-nowrap ${
                      isDeep ? 'text-amber-400 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    {row.htEndKm !== null ? row.htEndKm.toFixed(2) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-slate-300">
                    {row.fParam !== null ? row.fParam.toFixed(3) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-slate-300">
                    {row.qcDeg !== null ? row.qcDeg.toFixed(1) : '—'}
                  </td>
                  <td
                    className="px-3 py-2.5 text-slate-400 max-w-[180px] truncate"
                    title={row.participatingStations}
                  >
                    {row.participatingStations || '—'}
                  </td>
                </tr>
              );
            })}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-slate-400 font-sans">
                  No trajectories match the current Quality Control filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {sorted.length > 0 && (
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-800 flex items-center justify-between gap-4 text-xs">
          <span className="font-mono tabular-nums text-slate-400">
            Page {safePage} of {totalPages} ·{' '}
            {((safePage - 1) * pageSize + 1).toLocaleString()}–
            {Math.min(safePage * pageSize, sorted.length).toLocaleString()} of{' '}
            {sorted.length.toLocaleString()}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-800 bg-[#0B0F19] text-slate-300 hover:border-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-800 bg-[#0B0F19] text-slate-300 hover:border-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
