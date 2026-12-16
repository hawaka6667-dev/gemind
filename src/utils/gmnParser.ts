import type { LoadedFileInfo, MeteorTrajectory, ParseResult } from '../types/gmn';

/**
 * Splits a single line using the chosen delimiter while respecting RFC-4180 double quotes.
 */
export function splitDelimitedLine(line: string, delimiter: ';' | ','): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Checks if a raw cell string is a numeric value or a missing/NaN placeholder.
 */
export function parseNumericCell(value: string | undefined): number | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (
    trimmed === '' ||
    trimmed === '...' ||
    trimmed === '-' ||
    trimmed === '--' ||
    /^[-+]?nan$/i.test(trimmed) ||
    /^[-+]?inf(inity)?$/i.test(trimmed) ||
    /^null$/i.test(trimmed) ||
    /^none$/i.test(trimmed)
  ) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses a GMN UTC timestamp like "2025-12-14 02:15:33.123456" into epoch ms and UTC hour bucket.
 */
export function parseUtcTime(raw: string): { utcMs: number | null; utcHourKey: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { utcMs: null, utcHourKey: null };

  // Match YYYY-MM-DD[ T]HH:MM:SS(.fractional)?
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?/
  );
  if (match) {
    const [, year, month, day, hour, minute, second, frac] = match;
    const msPart = frac ? Number(frac.slice(0, 3).padEnd(3, '0')) : 0;
    const utcMs = Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
      msPart
    );
    if (Number.isFinite(utcMs)) {
      return {
        utcMs,
        utcHourKey: `${year}-${month}-${day} ${hour}:00`,
      };
    }
  }

  const parsed = Date.parse(trimmed.endsWith('Z') ? trimmed : `${trimmed}Z`);
  if (Number.isFinite(parsed)) {
    const d = new Date(parsed);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    return {
      utcMs: parsed,
      utcHourKey: `${yyyy}-${mm}-${dd} ${hh}:00`,
    };
  }

  return { utcMs: null, utcHourKey: null };
}

/**
 * Disambiguates duplicate "+/- sigma" headers by renaming each to "<Previous_Column_Name>_sigma".
 * Also guarantees all resulting headers are unique.
 */
export function disambiguateHeaders(rawHeaders: string[]): {
  headers: string[];
  sigmaRenamedCount: number;
} {
  const result: string[] = [];
  const usedCounts = new Map<string, number>();
  let sigmaRenamedCount = 0;
  let lastMetricHeader = 'Column';

  for (let i = 0; i < rawHeaders.length; i++) {
    const cleaned = rawHeaders[i].replace(/\s+/g, ' ').trim();
    const isSigma = /^(\+\/-|±)\s*sigma$/i.test(cleaned);

    let candidate: string;
    if (isSigma) {
      candidate = `${lastMetricHeader}_sigma`;
      sigmaRenamedCount++;
    } else {
      candidate = cleaned || `Column_${i + 1}`;
      lastMetricHeader = candidate;
    }

    const prevCount = usedCounts.get(candidate) ?? 0;
    if (prevCount === 0) {
      usedCounts.set(candidate, 1);
      result.push(candidate);
    } else {
      usedCounts.set(candidate, prevCount + 1);
      result.push(`${candidate}_${prevCount + 1}`);
    }
  }

  return { headers: result, sigmaRenamedCount };
}

/**
 * Normalizes a header name for flexible matching against known GMN column variants.
 */
function normalizeKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/[()[\],=%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUMERIC_NORMALIZED_SET = new Set<string>([
  'peak absmag',
  'peak mag',
  'htbeg km',
  'hbeg km',
  'htend km',
  'hend km',
  'vinit km/s',
  'vavg km/s',
  'vgeo km/s',
  'sol lon deg',
  'qc deg',
  'qc',
  'medianfiterr arcsec',
  'medianfiterr',
  'f param',
  'f',
  'mass tau 0.7 kg',
  'mass kg',
  'tisserandj',
  'tj',
  'beg in fov',
  'end in fov',
  'num stat',
  'beginning julian date',
  'julian date',
  'duration sec',
]);

/**
 * Checks whether a header line looks like a real column-header row rather than a separator or metadata comment.
 */
function isCandidateHeaderLine(content: string, delimiter: ';' | ','): boolean {
  const trimmed = content.trim();
  if (!trimmed) return false;
  // Reject horizontal rules like "---", "===", "###"
  if (/^[-=_*#\s]+$/.test(trimmed)) return false;

  const cells = splitDelimitedLine(trimmed, delimiter);
  if (cells.length < 3) return false;

  // Reject lines where almost all tokens are purely numeric (those are data rows)
  const nonNumericTokens = cells.filter((c) => c.length > 0 && parseNumericCell(c) === null);
  return nonNumericTokens.length >= Math.max(2, Math.floor(cells.length * 0.5));
}

function detectDelimiter(headerLine: string, fileName: string): ';' | ',' {
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const commaCount = (headerLine.match(/,/g) ?? []).length;

  // GMN column names contain commas like "Mass, tau = 0.7% (kg)", so semicolons win whenever present in multiple places
  if (semiCount >= 2) return ';';
  if (fileName.toLowerCase().endsWith('.csv') && commaCount >= 2) return ',';
  if (commaCount > semiCount && commaCount >= 2) return ',';
  return ';';
}

/**
 * Resolves a column index from a list of exact and normalized candidate names.
 */
function findColumnIndex(
  headers: string[],
  normalizedHeaders: string[],
  exactCandidates: string[],
  normalizedCandidates: string[],
  containsCandidates: string[] = []
): number {
  for (const exact of exactCandidates) {
    const idx = headers.findIndex((h) => h.toLowerCase() === exact.toLowerCase());
    if (idx !== -1) return idx;
  }
  for (const norm of normalizedCandidates) {
    const idx = normalizedHeaders.findIndex((h) => h === norm);
    if (idx !== -1) return idx;
  }
  for (const sub of containsCandidates) {
    const idx = normalizedHeaders.findIndex((h) => h.includes(sub) && !h.endsWith('_sigma'));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parses a GMN traj_summary_*.txt or .csv file content into typed MeteorTrajectory objects.
 */
export function parseGmnFile(content: string, fileName: string, sizeBytes = content.length): ParseResult {
  const warnings: string[] = [];
  const rawLines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  let headerLineIdx = -1;
  let headerRawText = '';
  let delimiter: ';' | ',' = fileName.toLowerCase().endsWith('.csv') ? ',' : ';';

  // Step 1: Inspect leading comment block to locate the FINAL #-prefixed header line
  let firstDataLineIdx = -1;
  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('#')) {
      const stripped = trimmed.replace(/^#+\s*/, '');
      const candidateDelim = detectDelimiter(stripped, fileName);
      if (isCandidateHeaderLine(stripped, candidateDelim)) {
        headerLineIdx = i;
        headerRawText = stripped;
        delimiter = candidateDelim;
      }
    } else {
      firstDataLineIdx = i;
      break;
    }
  }

  // Fallback for standard CSV/semicolon files without leading '#' comments
  if (headerLineIdx === -1 && firstDataLineIdx !== -1) {
    const firstNonEmpty = rawLines[firstDataLineIdx].trim();
    const candidateDelim = detectDelimiter(firstNonEmpty, fileName);
    if (isCandidateHeaderLine(firstNonEmpty, candidateDelim)) {
      headerLineIdx = firstDataLineIdx;
      headerRawText = firstNonEmpty;
      delimiter = candidateDelim;
      firstDataLineIdx = firstDataLineIdx + 1;
    }
  }

  if (headerLineIdx === -1 || !headerRawText) {
    throw new Error(
      `Could not locate a valid GMN header line in "${fileName}". Expected semicolon-delimited (# Unique trajectory identifier; ...) or CSV headers.`
    );
  }

  const rawHeaders = splitDelimitedLine(headerRawText, delimiter);
  const { headers, sigmaRenamedCount } = disambiguateHeaders(rawHeaders);
  const normalizedHeaders = headers.map(normalizeKey);

  // Map canonical scientific columns
  const colId = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Unique trajectory identifier', 'Unique trajectory', 'Trajectory ID'],
    ['unique trajectory identifier', 'unique trajectory', 'trajectory id'],
    ['unique trajectory']
  );
  const colUtc = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Beginning UTC Time', 'Beginning (UTC Time)', 'UTC Time'],
    ['beginning utc time', 'utc time', 'beginning utc'],
    ['utc time']
  );
  const colIauCode = findColumnIndex(
    headers,
    normalizedHeaders,
    ['IAU code', 'IAU (code)', 'Shower code', 'Shower'],
    ['iau code', 'shower code', 'shower'],
    ['iau code']
  );
  const colSolLon = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Sol lon (deg)', 'Sol lon', 'Solar longitude (deg)'],
    ['sol lon deg', 'sol lon', 'solar longitude deg'],
    ['sol lon']
  );
  const colPeakAbsMag = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Peak AbsMag', 'Peak (AbsMag)', 'Peak AbsMag (mag)'],
    ['peak absmag', 'peak absmag mag', 'peak mag'],
    ['peak absmag']
  );
  const colHtBeg = findColumnIndex(
    headers,
    normalizedHeaders,
    ['HtBeg (km)', 'Hbeg (km)', 'HtBeg'],
    ['htbeg km', 'hbeg km', 'htbeg'],
    ['htbeg']
  );
  const colHtEnd = findColumnIndex(
    headers,
    normalizedHeaders,
    ['HtEnd (km)', 'Hend (km)', 'HtEnd'],
    ['htend km', 'hend km', 'htend'],
    ['htend']
  );
  const colVInit = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Vinit (km/s)', 'Vinit', 'Vavg (km/s)'],
    ['vinit km/s', 'vinit', 'vavg km/s'],
    ['vinit']
  );
  const colVGeo = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Vgeo (km/s)', 'Vgeo'],
    ['vgeo km/s', 'vgeo'],
    ['vgeo']
  );
  const colQc = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Qc (deg)', 'Qc'],
    ['qc deg', 'qc'],
    []
  );
  const colFitErr = findColumnIndex(
    headers,
    normalizedHeaders,
    ['MedianFitErr (arcsec)', 'MedianFitErr'],
    ['medianfiterr arcsec', 'medianfiterr'],
    ['medianfiterr']
  );
  const colFParam = findColumnIndex(
    headers,
    normalizedHeaders,
    ['F param', 'F', 'F-param'],
    ['f param', 'f', 'f-param'],
    ['f param']
  );
  const colMass = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Mass, tau = 0.7% (kg)', 'Mass (kg)'],
    ['mass tau 0.7 kg', 'mass kg'],
    ['mass']
  );
  const colTisserand = findColumnIndex(
    headers,
    normalizedHeaders,
    ['TisserandJ', 'Tj', 'Tisserand J'],
    ['tisserandj', 'tj', 'tisserand j'],
    ['tisserand']
  );
  const colBegFov = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Beg in FOV', 'Beg in FOV (0/1)'],
    ['beg in fov', 'beg in fov 0/1'],
    ['beg in fov']
  );
  const colEndFov = findColumnIndex(
    headers,
    normalizedHeaders,
    ['End in FOV', 'End in FOV (0/1)'],
    ['end in fov', 'end in fov 0/1'],
    ['end in fov']
  );
  const colNumStat = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Num stat', 'Num stations', 'Stations count'],
    ['num stat', 'num stations', 'stations count'],
    ['num stat']
  );
  const colStations = findColumnIndex(
    headers,
    normalizedHeaders,
    ['Participating stations', 'Stations'],
    ['participating stations', 'stations'],
    ['participating stations']
  );

  // Validate that at least one core GMN science column exists so random text files don't pass silently
  const coreMatchedCount = [colPeakAbsMag, colHtEnd, colVInit, colVGeo, colSolLon, colIauCode].filter(
    (idx) => idx !== -1
  ).length;
  if (coreMatchedCount < 2) {
    throw new Error(
      `File "${fileName}" does not match expected GMN trajectory columns (missing Peak AbsMag, HtEnd, Vinit/Vgeo, Sol lon, or IAU code).`
    );
  }

  const startIdx = firstDataLineIdx === -1 ? headerLineIdx + 1 : firstDataLineIdx;
  const trajectories: MeteorTrajectory[] = [];
  let rawRowCount = 0;

  for (let i = startIdx; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    rawRowCount++;
    const cells = splitDelimitedLine(trimmed, delimiter);
    if (cells.length < 2) continue;

    const fields: Record<string, string | number | null> = {};
    for (let c = 0; c < headers.length; c++) {
      const headerName = headers[c];
      const normName = normalizedHeaders[c];
      const rawVal = cells[c] ?? '';
      if (headerName.endsWith('_sigma') || NUMERIC_NORMALIZED_SET.has(normName)) {
        fields[headerName] = parseNumericCell(rawVal);
      } else {
        fields[headerName] = rawVal.trim();
      }
    }

    const rawId = colId !== -1 ? (cells[colId] ?? '').trim() : '';
    const utcTime = colUtc !== -1 ? (cells[colUtc] ?? '').trim() : '';
    const { utcMs, utcHourKey } = parseUtcTime(utcTime);

    const rawIau = colIauCode !== -1 ? (cells[colIauCode] ?? '').trim() : '';
    const iauCode = rawIau === '' || rawIau === '-1' ? '...' : rawIau;

    const begFovRaw = colBegFov !== -1 ? parseNumericCell(cells[colBegFov]) : null;
    const endFovRaw = colEndFov !== -1 ? parseNumericCell(cells[colEndFov]) : null;
    const numStatRaw = colNumStat !== -1 ? parseNumericCell(cells[colNumStat]) : null;

    const stationsStr = colStations !== -1 ? (cells[colStations] ?? '').trim() : '';

    trajectories.push({
      id: rawId || `${fileName}#row-${rawRowCount}`,
      sourceFile: fileName,
      utcTime,
      utcMs,
      utcHourKey,
      iauCode,
      solLonDeg: colSolLon !== -1 ? parseNumericCell(cells[colSolLon]) : null,
      peakAbsMag: colPeakAbsMag !== -1 ? parseNumericCell(cells[colPeakAbsMag]) : null,
      htBegKm: colHtBeg !== -1 ? parseNumericCell(cells[colHtBeg]) : null,
      htEndKm: colHtEnd !== -1 ? parseNumericCell(cells[colHtEnd]) : null,
      vInitKmS: colVInit !== -1 ? parseNumericCell(cells[colVInit]) : null,
      vGeoKmS: colVGeo !== -1 ? parseNumericCell(cells[colVGeo]) : null,
      qcDeg: colQc !== -1 ? parseNumericCell(cells[colQc]) : null,
      medianFitErrArcsec: colFitErr !== -1 ? parseNumericCell(cells[colFitErr]) : null,
      fParam: colFParam !== -1 ? parseNumericCell(cells[colFParam]) : null,
      massKg: colMass !== -1 ? parseNumericCell(cells[colMass]) : null,
      tisserandJ: colTisserand !== -1 ? parseNumericCell(cells[colTisserand]) : null,
      begInFov: begFovRaw !== null ? Math.round(begFovRaw) : null,
      endInFov: endFovRaw !== null ? Math.round(endFovRaw) : null,
      numStations: numStatRaw !== null ? Math.round(numStatRaw) : null,
      participatingStations: stationsStr,
      fields,
    });
  }

  if (trajectories.length === 0) {
    throw new Error(`No trajectory data rows were found in "${fileName}".`);
  }

  const fileInfo: LoadedFileInfo = {
    fileName,
    sizeBytes,
    rawRowCount,
    acceptedRowCount: trajectories.length,
    duplicateSkippedCount: 0,
    delimiter,
    columnCount: headers.length,
    sigmaColumnsRenamed: sigmaRenamedCount,
  };

  return { trajectories, fileInfo, headers, warnings };
}

/**
 * Merges new parsed files into an existing trajectory list, deduplicating by trajectory ID.
 */
export function mergeTrajectoryBatches(
  existing: MeteorTrajectory[],
  incomingResults: ParseResult[]
): {
  merged: MeteorTrajectory[];
  addedFileInfos: LoadedFileInfo[];
  totalDuplicatesSkipped: number;
} {
  const seenIds = new Set<string>(existing.map((t) => t.id));
  const merged = [...existing];
  const addedFileInfos: LoadedFileInfo[] = [];
  let totalDuplicatesSkipped = 0;

  for (const res of incomingResults) {
    let accepted = 0;
    let skipped = 0;

    for (const traj of res.trajectories) {
      if (seenIds.has(traj.id)) {
        skipped++;
        totalDuplicatesSkipped++;
      } else {
        seenIds.add(traj.id);
        merged.push(traj);
        accepted++;
      }
    }

    addedFileInfos.push({
      ...res.fileInfo,
      acceptedRowCount: accepted,
      duplicateSkippedCount: skipped,
    });
  }

  return { merged, addedFileInfos, totalDuplicatesSkipped };
}
