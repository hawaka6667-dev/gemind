import type {
  AblationPoint,
  ActivityBin,
  DatasetKPIs,
  FParamBin,
  LuminosityBin,
  MeteorTrajectory,
  PopulationIndexFit,
  QCFilters,
  SortConfig,
} from '../types/gmn';

export const FIREBALL_MAG_THRESHOLD = -4.0;
export const METEORITE_ALTITUDE_KM = 35.0;

export const DEFAULT_QC_FILTERS: QCFilters = {
  selectedShowers: [],
  maxPeakAbsMag: 6.5,
  fireballsOnly: false,
  requireFullFov: true,
  minQcDeg: 15.0,
  maxMedianFitErr: 120.0,
};

/**
 * Extracts sorted list of unique IAU shower codes along with their raw counts.
 */
export function getShowerSummary(
  trajectories: MeteorTrajectory[]
): Array<{ code: string; count: number }> {
  const counts = new Map<string, number>();
  for (const t of trajectories) {
    const code = t.iauCode || '...';
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => {
      // Keep sporadic "..." after named showers or by count desc
      if (b.count !== a.count) return b.count - a.count;
      return a.code.localeCompare(b.code);
    });
}

/**
 * Applies interactive Quality Control filters in real time.
 */
export function filterTrajectories(
  trajectories: MeteorTrajectory[],
  filters: QCFilters
): MeteorTrajectory[] {
  const showerSet =
    filters.selectedShowers.length > 0 ? new Set(filters.selectedShowers) : null;
  const magLimit = filters.fireballsOnly ? FIREBALL_MAG_THRESHOLD : filters.maxPeakAbsMag;

  return trajectories.filter((t) => {
    if (showerSet && !showerSet.has(t.iauCode)) {
      return false;
    }

    // Fireball / Peak AbsMag threshold
    if (t.peakAbsMag === null || t.peakAbsMag > magLimit) {
      return false;
    }

    // FOV completeness (Beg in FOV == 1 && End in FOV == 1)
    if (filters.requireFullFov) {
      if (t.begInFov !== 1 || t.endInFov !== 1) {
        return false;
      }
    }

    // Convergence angle Qc (deg)
    if (filters.minQcDeg > 0) {
      if (t.qcDeg === null || t.qcDeg < filters.minQcDeg) {
        return false;
      }
    }

    // Astrometric fit error (arcsec)
    if (t.medianFitErrArcsec === null || t.medianFitErrArcsec > filters.maxMedianFitErr) {
      return false;
    }

    return true;
  });
}

/**
 * Computes OLS linear regression on (x, y) pairs: y = slope * x + intercept.
 */
export function computeOrdinaryLeastSquares(
  points: Array<{ x: number; y: number }>
): { slope: number; intercept: number; rSquared: number } | null {
  const n = points.length;
  if (n < 2) return null;

  let sumX = 0;
  let sumY = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  if (sxx === 0) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.x + intercept;
    const err = p.y - pred;
    ssRes += err * err;
  }

  const rSquared = syy === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / syy));
  return { slope, intercept, rSquared };
}

/**
 * Computes the 0.5-mag Luminosity Frequency Distribution (+4.0 down to -10.0)
 * and cumulative log10(N <= M) curve with OLS Population Index r = 10^slope.
 */
export function computeLuminosityDistribution(
  trajectories: MeteorTrajectory[],
  fitBoundA = -1.0,
  fitBoundB = -4.5
): { bins: LuminosityBin[]; fit: PopulationIndexFit | null } {
  const faintBound = Math.max(fitBoundA, fitBoundB);
  const brightBound = Math.min(fitBoundA, fitBoundB);

  const mags = trajectories
    .map((t) => t.peakAbsMag)
    .filter((m): m is number => m !== null && Number.isFinite(m));

  // Create 0.5 mag bins ordered from faint (+4.0) to bright (-10.0)
  // Each bin edge M represents the upper (fainter) boundary of (M - 0.5, M].
  // e.g. M = +4.0 captures (+3.5, +4.0], M = -4.0 captures (-4.5, -4.0], ..., M = -10.0 captures <= -10.0
  const binEdges: number[] = [];
  for (let m = 4.0; m >= -10.0; m = Math.round((m - 0.5) * 10) / 10) {
    binEdges.push(m);
  }

  const bins: LuminosityBin[] = binEdges.map((edge) => {
    let count = 0;
    let cumulativeCount = 0;

    for (const mag of mags) {
      if (mag <= edge) {
        cumulativeCount++;
      }
      if (edge === -10.0) {
        if (mag <= -10.0) count++;
      } else if (edge === 4.0) {
        if (mag > 3.5 && mag <= 4.0) count++;
      } else {
        if (mag > edge - 0.5 && mag <= edge) count++;
      }
    }

    const log10Cumulative = cumulativeCount > 0 ? Math.log10(cumulativeCount) : null;
    const formattedEdge = edge > 0 ? `+${edge.toFixed(1)}` : edge.toFixed(1);
    const lowerStr =
      edge === -10.0 ? '≤ -10.0' : `${(edge - 0.5).toFixed(1)} to ${formattedEdge}`;

    return {
      binEdge: edge,
      binLabel: formattedEdge,
      rangeLabel: lowerStr,
      count,
      cumulativeCount,
      log10Cumulative,
      fitLog10Cumulative: null,
      isFireballBin: edge <= FIREBALL_MAG_THRESHOLD,
    };
  });

  // Fit OLS on bins inside [brightBound, faintBound] where log10(N <= M) is defined
  const fitPoints: Array<{ x: number; y: number }> = [];
  for (const bin of bins) {
    if (
      bin.binEdge >= brightBound - 1e-9 &&
      bin.binEdge <= faintBound + 1e-9 &&
      bin.log10Cumulative !== null
    ) {
      fitPoints.push({ x: bin.binEdge, y: bin.log10Cumulative });
    }
  }

  const ols = computeOrdinaryLeastSquares(fitPoints);
  let fit: PopulationIndexFit | null = null;

  if (ols) {
    const r = Math.pow(10, ols.slope);
    fit = {
      r,
      slope: ols.slope,
      intercept: ols.intercept,
      rSquared: ols.rSquared,
      pointsUsed: fitPoints.length,
      faintBound,
      brightBound,
    };

    for (const bin of bins) {
      if (bin.binEdge >= brightBound - 1e-9 && bin.binEdge <= faintBound + 1e-9) {
        bin.fitLog10Cumulative = Number((ols.slope * bin.binEdge + ols.intercept).toFixed(4));
      }
    }
  }

  return { bins, fit };
}

/**
 * Builds the Activity Profile grouped either by Solar Longitude (0.1 deg bins) or UTC Hour.
 */
export function computeActivityProfile(
  trajectories: MeteorTrajectory[],
  axisMode: 'solLon' | 'utcHour'
): ActivityBin[] {
  if (axisMode === 'solLon') {
    const binMap = new Map<number, { total: number; fireballs: number }>();

    for (const t of trajectories) {
      if (t.solLonDeg === null || !Number.isFinite(t.solLonDeg)) continue;
      // Floor to 0.1 degree bin
      const binVal = Math.floor(t.solLonDeg * 10 + 1e-9) / 10;
      const entry = binMap.get(binVal) ?? { total: 0, fireballs: 0 };
      entry.total++;
      if (t.peakAbsMag !== null && t.peakAbsMag <= FIREBALL_MAG_THRESHOLD) {
        entry.fireballs++;
      }
      binMap.set(binVal, entry);
    }

    const keys = Array.from(binMap.keys()).sort((a, b) => a - b);
    if (keys.length === 0) return [];

    const minKey = keys[0];
    const maxKey = keys[keys.length - 1];
    const spanBins = Math.round((maxKey - minKey) * 10);

    // Fill contiguous 0.1 deg bins when span is reasonable (<= 20 degrees = 200 bins)
    const finalKeys: number[] = [];
    if (spanBins <= 200) {
      for (let i = 0; i <= spanBins; i++) {
        finalKeys.push(Math.round((minKey + i * 0.1) * 10) / 10);
      }
    } else {
      finalKeys.push(...keys);
    }

    return finalKeys.map((val) => {
      const entry = binMap.get(val) ?? { total: 0, fireballs: 0 };
      const label = `${val.toFixed(1)}°`;
      return {
        key: label,
        label,
        sortValue: val,
        totalCount: entry.total,
        fireballCount: entry.fireballs,
        fireballPercent: entry.total > 0 ? (entry.fireballs / entry.total) * 100 : 0,
      };
    });
  }

  // UTC Hour mode
  const hourMap = new Map<string, { sortValue: number; total: number; fireballs: number }>();
  for (const t of trajectories) {
    if (!t.utcHourKey || t.utcMs === null) continue;
    const hourFloorMs = Math.floor(t.utcMs / 3600000) * 3600000;
    const existing = hourMap.get(t.utcHourKey) ?? {
      sortValue: hourFloorMs,
      total: 0,
      fireballs: 0,
    };
    existing.total++;
    if (t.peakAbsMag !== null && t.peakAbsMag <= FIREBALL_MAG_THRESHOLD) {
      existing.fireballs++;
    }
    hourMap.set(t.utcHourKey, existing);
  }

  const sortedHours = Array.from(hourMap.entries()).sort((a, b) => a[1].sortValue - b[1].sortValue);
  if (sortedHours.length === 0) return [];

  const minMs = sortedHours[0][1].sortValue;
  const maxMs = sortedHours[sortedHours.length - 1][1].sortValue;
  const hourSpan = Math.round((maxMs - minMs) / 3600000);

  if (hourSpan <= 240) {
    const results: ActivityBin[] = [];
    for (let h = 0; h <= hourSpan; h++) {
      const ms = minMs + h * 3600000;
      const d = new Date(ms);
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const hh = String(d.getUTCHours()).padStart(2, '0');
      const key = `${yyyy}-${mm}-${dd} ${hh}:00`;
      const shortLabel = `${mm}-${dd} ${hh}h`;
      const entry = hourMap.get(key) ?? { sortValue: ms, total: 0, fireballs: 0 };
      results.push({
        key,
        label: shortLabel,
        sortValue: ms,
        totalCount: entry.total,
        fireballCount: entry.fireballs,
        fireballPercent: entry.total > 0 ? (entry.fireballs / entry.total) * 100 : 0,
      });
    }
    return results;
  }

  return sortedHours.map(([key, entry]) => ({
    key,
    label: key.slice(5, 13) + 'h',
    sortValue: entry.sortValue,
    totalCount: entry.total,
    fireballCount: entry.fireballs,
    fireballPercent: entry.total > 0 ? (entry.fireballs / entry.total) * 100 : 0,
  }));
}

/**
 * Maps Peak AbsMag to warm-to-cool color and radius for the Atmospheric Penetration scatter chart.
 */
export function mapMagnitudeVisual(peakAbsMag: number | null): { radius: number; color: string } {
  if (peakAbsMag === null) return { radius: 3.5, color: '#64748B' };
  if (peakAbsMag <= -7.0) return { radius: 9.5, color: '#EF4444' }; // Superbolide red
  if (peakAbsMag <= -5.5) return { radius: 8.0, color: '#F97316' }; // Bright fireball orange
  if (peakAbsMag <= -4.0) return { radius: 6.5, color: '#F59E0B' }; // Fireball amber
  if (peakAbsMag <= -2.0) return { radius: 4.8, color: '#10B981' }; // Bright meteor emerald
  if (peakAbsMag <= 0.0) return { radius: 3.8, color: '#06B6D4' }; // Medium meteor cyan
  return { radius: 3.0, color: '#64748B' }; // Faint meteor slate
}

/**
 * Prepares scatter data for Vinit (km/s) vs HtEnd (km).
 */
export function computeAblationScatter(trajectories: MeteorTrajectory[]): AblationPoint[] {
  const points: AblationPoint[] = [];

  for (const t of trajectories) {
    if (t.vInitKmS === null || t.htEndKm === null) continue;
    const { radius, color } = mapMagnitudeVisual(t.peakAbsMag);
    points.push({
      id: t.id,
      vInitKmS: t.vInitKmS,
      htEndKm: t.htEndKm,
      htBegKm: t.htBegKm,
      peakAbsMag: t.peakAbsMag,
      iauCode: t.iauCode,
      utcTime: t.utcTime,
      participatingStations: t.participatingStations,
      fParam: t.fParam,
      radius,
      color,
      isFireball: t.peakAbsMag !== null && t.peakAbsMag <= FIREBALL_MAG_THRESHOLD,
    });
  }

  // Render fainter points first so bright fireballs sit visibly on top
  return points.sort((a, b) => (b.peakAbsMag ?? 10) - (a.peakAbsMag ?? 10));
}

/**
 * Computes F-parameter histogram (0.0 to 1.0 in 0.05 bins) comparing regular meteors vs fireballs.
 */
export function computeFParamDistribution(trajectories: MeteorTrajectory[]): {
  bins: FParamBin[];
  regularMedian: number | null;
  fireballMedian: number | null;
  regularTotal: number;
  fireballTotal: number;
} {
  const binCount = 20;
  const step = 0.05;
  const regularCounts = new Array<number>(binCount).fill(0);
  const fireballCounts = new Array<number>(binCount).fill(0);
  const regularVals: number[] = [];
  const fireballVals: number[] = [];

  for (const t of trajectories) {
    if (t.fParam === null || !Number.isFinite(t.fParam)) continue;
    if (t.fParam < 0 || t.fParam > 1) continue;

    const idx = Math.min(binCount - 1, Math.floor(t.fParam / step));
    const isFireball = t.peakAbsMag !== null && t.peakAbsMag <= FIREBALL_MAG_THRESHOLD;
    if (isFireball) {
      fireballCounts[idx]++;
      fireballVals.push(t.fParam);
    } else {
      regularCounts[idx]++;
      regularVals.push(t.fParam);
    }
  }

  const regularTotal = regularVals.length;
  const fireballTotal = fireballVals.length;

  const bins: FParamBin[] = Array.from({ length: binCount }, (_, idx) => {
    const binStart = Math.round(idx * step * 100) / 100;
    const binEnd = Math.round((idx + 1) * step * 100) / 100;
    const regularCount = regularCounts[idx];
    const fireballCount = fireballCounts[idx];
    return {
      binStart,
      binEnd,
      label: binStart.toFixed(2),
      regularCount,
      fireballCount,
      regularPct: regularTotal > 0 ? Number(((regularCount / regularTotal) * 100).toFixed(2)) : 0,
      fireballPct:
        fireballTotal > 0 ? Number(((fireballCount / fireballTotal) * 100).toFixed(2)) : 0,
    };
  });

  const median = (arr: number[]): number | null => {
    if (arr.length === 0) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  };

  return {
    bins,
    regularMedian: median(regularVals),
    fireballMedian: median(fireballVals),
    regularTotal,
    fireballTotal,
  };
}

/**
 * Computes top-level KPI metrics from the filtered dataset.
 */
export function computeDatasetKPIs(
  trajectories: MeteorTrajectory[],
  populationIndex: PopulationIndexFit | null
): DatasetKPIs {
  const totalValid = trajectories.length;
  let fireballCount = 0;
  let brightestEvent: MeteorTrajectory | null = null;
  let deepestEvent: MeteorTrajectory | null = null;

  for (const t of trajectories) {
    if (t.peakAbsMag !== null) {
      if (t.peakAbsMag <= FIREBALL_MAG_THRESHOLD) {
        fireballCount++;
      }
      if (
        brightestEvent === null ||
        brightestEvent.peakAbsMag === null ||
        t.peakAbsMag < brightestEvent.peakAbsMag
      ) {
        brightestEvent = t;
      }
    }

    if (t.htEndKm !== null) {
      if (
        deepestEvent === null ||
        deepestEvent.htEndKm === null ||
        t.htEndKm < deepestEvent.htEndKm
      ) {
        deepestEvent = t;
      }
    }
  }

  return {
    totalValid,
    fireballCount,
    fireballRatioPct: totalValid > 0 ? (fireballCount / totalValid) * 100 : 0,
    brightestEvent,
    deepestEvent,
    populationIndex,
  };
}

/**
 * Sorts trajectories by the active table column and direction, always keeping nulls at the end.
 */
export function sortTrajectories(
  trajectories: MeteorTrajectory[],
  sort: SortConfig
): MeteorTrajectory[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...trajectories].sort((a, b) => {
    if (sort.column === 'utcTime') {
      const av = a.utcMs ?? a.utcTime;
      const bv = b.utcMs ?? b.utcTime;
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * factor;
      }
      return String(av).localeCompare(String(bv)) * factor;
    }
    if (sort.column === 'iauCode' || sort.column === 'participatingStations') {
      return a[sort.column].localeCompare(b[sort.column]) * factor;
    }

    const av = a[sort.column];
    const bv = b[sort.column];
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return (av - bv) * factor;
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds an RFC-4180 CSV string for the currently filtered trajectories.
 */
export function buildFilteredCsv(trajectories: MeteorTrajectory[]): string {
  const columns = [
    'Unique trajectory identifier',
    'Beginning UTC Time',
    'IAU code',
    'Sol lon (deg)',
    'Peak AbsMag',
    'Vinit (km/s)',
    'Vgeo (km/s)',
    'HtBeg (km)',
    'HtEnd (km)',
    'F param',
    'Qc (deg)',
    'MedianFitErr (arcsec)',
    'Mass, tau = 0.7% (kg)',
    'TisserandJ',
    'Beg in FOV',
    'End in FOV',
    'Participating stations',
    'Source file',
  ];

  const lines: string[] = [columns.map(escapeCsvCell).join(',')];

  for (const t of trajectories) {
    const row = [
      t.id,
      t.utcTime,
      t.iauCode,
      t.solLonDeg,
      t.peakAbsMag,
      t.vInitKmS,
      t.vGeoKmS,
      t.htBegKm,
      t.htEndKm,
      t.fParam,
      t.qcDeg,
      t.medianFitErrArcsec,
      t.massKg,
      t.tisserandJ,
      t.begInFov,
      t.endInFov,
      t.participatingStations,
      t.sourceFile,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return lines.join('\n');
}
