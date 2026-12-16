export interface MeteorTrajectory {
  /** Unique trajectory identifier from GMN file (or synthetic file+row fallback if missing) */
  id: string;
  /** Source file name this record was loaded from */
  sourceFile: string;
  /** Beginning UTC Time string (e.g. "2025-12-14 02:14:33.123456") */
  utcTime: string;
  /** Parsed UTC timestamp in ms (null if unparseable) */
  utcMs: number | null;
  /** Truncated UTC hour key "YYYY-MM-DD HH:00" for time-series binning */
  utcHourKey: string | null;
  /** IAU shower code (e.g. "GEM", "..." for sporadic) */
  iauCode: string;
  /** Solar longitude in degrees */
  solLonDeg: number | null;
  /** Peak Absolute Magnitude */
  peakAbsMag: number | null;
  /** Beginning height in km */
  htBegKm: number | null;
  /** Ending height in km */
  htEndKm: number | null;
  /** Initial velocity in km/s */
  vInitKmS: number | null;
  /** Geocentric velocity in km/s */
  vGeoKmS: number | null;
  /** Convergence angle Qc in degrees */
  qcDeg: number | null;
  /** Median astrometric fit error in arcseconds */
  medianFitErrArcsec: number | null;
  /** Light-curve skewness F parameter (0..1) */
  fParam: number | null;
  /** Photometric mass (tau = 0.7%) in kg */
  massKg: number | null;
  /** Tisserand parameter with respect to Jupiter */
  tisserandJ: number | null;
  /** Beginning in FOV flag (1 = inside, 0 = outside) */
  begInFov: number | null;
  /** End in FOV flag (1 = inside, 0 = outside) */
  endInFov: number | null;
  /** Number of participating stations */
  numStations: number | null;
  /** Comma-separated participating station codes */
  participatingStations: string;
  /** Full parsed key-value map with disambiguated _sigma columns */
  fields: Record<string, string | number | null>;
}

export interface LoadedFileInfo {
  fileName: string;
  sizeBytes: number;
  rawRowCount: number;
  acceptedRowCount: number;
  duplicateSkippedCount: number;
  delimiter: ';' | ',';
  columnCount: number;
  sigmaColumnsRenamed: number;
}

export interface ParseResult {
  trajectories: MeteorTrajectory[];
  fileInfo: LoadedFileInfo;
  headers: string[];
  warnings: string[];
}

export interface QCFilters {
  /** Selected IAU shower codes. Empty array means "All" showers. */
  selectedShowers: string[];
  /** Upper bound for Peak AbsMag (events <= maxPeakAbsMag pass). Default 6.5. */
  maxPeakAbsMag: number;
  /** One-click override: Peak AbsMag <= -4.0 */
  fireballsOnly: boolean;
  /** Require Beg in FOV == 1 && End in FOV == 1 (default true) */
  requireFullFov: boolean;
  /** Minimum convergence angle Qc in degrees (default 15.0) */
  minQcDeg: number;
  /** Maximum median fit error in arcseconds (default 120.0) */
  maxMedianFitErr: number;
}

export interface LuminosityBin {
  /** Bin label e.g. "-4.0" representing [-4.0, -3.5) or center */
  binEdge: number;
  binLabel: string;
  rangeLabel: string;
  count: number;
  cumulativeCount: number;
  log10Cumulative: number | null;
  fitLog10Cumulative: number | null;
  isFireballBin: boolean;
}

export interface PopulationIndexFit {
  r: number;
  slope: number;
  intercept: number;
  rSquared: number;
  pointsUsed: number;
  faintBound: number;
  brightBound: number;
}

export interface ActivityBin {
  key: string;
  label: string;
  sortValue: number;
  totalCount: number;
  fireballCount: number;
  fireballPercent: number;
}

export interface AblationPoint {
  id: string;
  vInitKmS: number;
  htEndKm: number;
  htBegKm: number | null;
  peakAbsMag: number | null;
  iauCode: string;
  utcTime: string;
  participatingStations: string;
  fParam: number | null;
  radius: number;
  color: string;
  isFireball: boolean;
}

export interface FParamBin {
  binStart: number;
  binEnd: number;
  label: string;
  regularCount: number;
  fireballCount: number;
  regularPct: number;
  fireballPct: number;
}

export interface DatasetKPIs {
  totalValid: number;
  fireballCount: number;
  fireballRatioPct: number;
  brightestEvent: MeteorTrajectory | null;
  deepestEvent: MeteorTrajectory | null;
  populationIndex: PopulationIndexFit | null;
}

export type SortColumn =
  | 'utcTime'
  | 'iauCode'
  | 'peakAbsMag'
  | 'vGeoKmS'
  | 'htBegKm'
  | 'htEndKm'
  | 'fParam'
  | 'qcDeg'
  | 'participatingStations';

export interface SortConfig {
  column: SortColumn;
  direction: 'asc' | 'desc';
}
