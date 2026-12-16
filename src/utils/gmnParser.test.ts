import test from 'node:test';
import assert from 'node:assert/strict';
import {
  disambiguateHeaders,
  mergeTrajectoryBatches,
  parseGmnFile,
  parseNumericCell,
  parseUtcTime,
} from './gmnParser';

const SAMPLE_GMN_TXT = `# Summary generated on: 2025-12-14 08:00:00 UTC
# Global Meteor Network Trajectory Summary
#
# ---
# Unique trajectory identifier; Beginning Julian date; Beginning UTC Time; IAU (No); IAU code; Sol lon (deg); Vgeo (km/s); +/- sigma; Vinit (km/s); +/- sigma; Peak AbsMag; +/- sigma; HtBeg (km); HtEnd (km); Qc (deg); MedianFitErr (arcsec); F param; Mass, tau = 0.7% (kg); TisserandJ; Beg in FOV; End in FOV; Num stat; Participating stations
# ---
20251214010001_GEM01; 2461023.54167; 2025-12-14 01:00:01.123456; 4; GEM; 262.12; 34.12; 0.15; 36.05; 0.18; -5.42; 0.08; 98.4; 42.1; 28.5; 45.2; 0.64; 0.0125; 2.15; 1; 1; 4; US0001,US0002,US0003,US0004
20251214011510_SPO01; 2461023.55220; 2025-12-14 01:15:10.000000; -1; ...; 262.14; 41.80; nan; 43.20; 0.40; 1.25; ; 102.0; 84.5; 12.0; 90.5; nan; nan; 1.80; 1; 0; 2; CA0001,CA0002
`;

test('disambiguateHeaders renames repeated +/- sigma columns using preceding metric name', () => {
  const { headers, sigmaRenamedCount } = disambiguateHeaders([
    'Vgeo (km/s)',
    '+/- sigma',
    'Peak AbsMag',
    '+/- sigma',
    'HtEnd (km)',
    '± sigma',
  ]);
  assert.deepEqual(headers, [
    'Vgeo (km/s)',
    'Vgeo (km/s)_sigma',
    'Peak AbsMag',
    'Peak AbsMag_sigma',
    'HtEnd (km)',
    'HtEnd (km)_sigma',
  ]);
  assert.equal(sigmaRenamedCount, 3);
});

test('parseNumericCell handles floats, ints, nan, empty strings, and ellipses', () => {
  assert.equal(parseNumericCell(' -5.42 '), -5.42);
  assert.equal(parseNumericCell('1'), 1);
  assert.equal(parseNumericCell('nan'), null);
  assert.equal(parseNumericCell('NaN'), null);
  assert.equal(parseNumericCell(''), null);
  assert.equal(parseNumericCell('...'), null);
  assert.equal(parseNumericCell('inf'), null);
});

test('parseUtcTime parses GMN timestamps into ms and hour buckets', () => {
  const res = parseUtcTime('2025-12-14 01:15:10.500000');
  assert.equal(res.utcHourKey, '2025-12-14 01:00');
  assert.equal(res.utcMs, Date.UTC(2025, 11, 14, 1, 15, 10, 500));
});

test('parseGmnFile extracts final # header line, disambiguates sigma columns, and casts types', () => {
  const result = parseGmnFile(SAMPLE_GMN_TXT, 'traj_summary_20251214.txt');
  assert.equal(result.fileInfo.delimiter, ';');
  assert.equal(result.fileInfo.sigmaColumnsRenamed, 3);
  assert.equal(result.trajectories.length, 2);

  const first = result.trajectories[0];
  assert.equal(first.id, '20251214010001_GEM01');
  assert.equal(first.iauCode, 'GEM');
  assert.equal(first.peakAbsMag, -5.42);
  assert.equal(first.vGeoKmS, 34.12);
  assert.equal(first.vInitKmS, 36.05);
  assert.equal(first.htBegKm, 98.4);
  assert.equal(first.htEndKm, 42.1);
  assert.equal(first.qcDeg, 28.5);
  assert.equal(first.medianFitErrArcsec, 45.2);
  assert.equal(first.fParam, 0.64);
  assert.equal(first.massKg, 0.0125);
  assert.equal(first.tisserandJ, 2.15);
  assert.equal(first.begInFov, 1);
  assert.equal(first.endInFov, 1);
  assert.equal(first.fields['Vgeo (km/s)_sigma'], 0.15);
  assert.equal(first.fields['Vinit (km/s)_sigma'], 0.18);
  assert.equal(first.fields['Peak AbsMag_sigma'], 0.08);

  const second = result.trajectories[1];
  assert.equal(second.iauCode, '...');
  assert.equal(second.fields['Vgeo (km/s)_sigma'], null);
  assert.equal(second.fields['Peak AbsMag_sigma'], null);
  assert.equal(second.fParam, null);
  assert.equal(second.massKg, null);
  assert.equal(second.endInFov, 0);
});

test('parseGmnFile supports comma-delimited CSV with quoted headers and values', () => {
  const csv = `Unique trajectory identifier,Beginning UTC Time,IAU code,Sol lon (deg),Peak AbsMag,Vinit (km/s),Vgeo (km/s),HtBeg (km),HtEnd (km),Qc (deg),MedianFitErr (arcsec),F param,"Mass, tau = 0.7% (kg)",Beg in FOV,End in FOV,Participating stations
EV01,2025-12-14 02:30:00,GEM,262.25,-4.8,35.9,34.0,97.2,34.5,31.2,38.0,0.71,0.025,1,1,"UK0001,UK0002"
`;
  const result = parseGmnFile(csv, 'traj_summary_20251214.csv');
  assert.equal(result.fileInfo.delimiter, ',');
  assert.equal(result.trajectories.length, 1);
  assert.equal(result.trajectories[0].massKg, 0.025);
  assert.equal(result.trajectories[0].participatingStations, 'UK0001,UK0002');
});

test('mergeTrajectoryBatches deduplicates overlapping trajectory IDs across files', () => {
  const batch1 = parseGmnFile(SAMPLE_GMN_TXT, 'day1.txt');
  const batch2 = parseGmnFile(SAMPLE_GMN_TXT, 'day1_copy.txt');
  const firstMerge = mergeTrajectoryBatches([], [batch1]);
  assert.equal(firstMerge.merged.length, 2);

  const secondMerge = mergeTrajectoryBatches(firstMerge.merged, [batch2]);
  assert.equal(secondMerge.merged.length, 2);
  assert.equal(secondMerge.totalDuplicatesSkipped, 2);
  assert.equal(secondMerge.addedFileInfos[0].acceptedRowCount, 0);
});

test('parseGmnFile rejects non-GMN files with clear error', () => {
  assert.throws(() => parseGmnFile('hello world\njust random text', 'bad.txt'), /header line|GMN/i);
});

test('parseGmnFile merges real GMN 2-row split headers and parses True/False FOV flags', () => {
  const realTwoRow = `# Summary generated on 2026-12-16 01:46:45.745428+00:00 UTC
\r#  Unique trajectory;      Beginning      ;        Beginning          ;   IAU;   IAU;   Sol lon ;    Vgeo  ;    +/- ;   Vinit  ;    +/- ;   HtBeg ;   +/-  ;   HtEnd ;   +/-  ; Duration;  Peak ;  Peak Ht;   F  ;  Mass kg;   Qc ; MedianFitErr; Beg in; End in;  Num;      Participating
\r#      identifier   ;     Julian date     ;         UTC Time          ;    No;  code;     deg   ;    km/s  ;   sigma;    km/s  ;   sigma;     km  ;  sigma ;     km  ;  sigma ;   sec   ; AbsMag;     km  ; param; tau=0.7%;  deg ;    arcsec   ;   FOV ;   FOV ; stat;         stations
\r# ------------------; --------------------; --------------------------; -----; -----; ----------; ---------; -------; ---------; -------; --------; -------; --------; -------; --------; ------; --------; -----; --------; -----; ------------; ------; ------; ----; ----------------------
\r20261212094721_kiRn9; 2461386.907892212272; 2026-12-12 09:47:21.887140;     4;   GEM; 260.000860;  35.38082;  0.5387;  37.05165;  0.5142;  94.4901;    0.04;  83.2074;    0.04;     0.34;  +0.06;  85.6703; 0.782; 6.09e-05; 31.50;        61.31;   True;   True;    4; USL00L,USL00P,USL01D,USL01E
\r20261212095133_Ox5PZ; 2461386.910803718027; 2026-12-12 09:51:33.441238;    16;   HYD; 260.003821;  58.65780;  0.2608;  59.74630;  0.2563; 113.8304;    0.01;  87.8549;    0.01;     0.57;  -4.44;  97.8655; 0.615; 1.25e-03; 85.05;        54.08;   True;  False;    6; US001Z,US0028
`;
  const result = parseGmnFile(realTwoRow, 'traj_summary_20261212_solrange_260.0-261.0.txt');
  assert.equal(result.fileInfo.sigmaColumnsRenamed, 4);
  assert.equal(result.trajectories.length, 2);

  const first = result.trajectories[0];
  assert.equal(first.id, '20261212094721_kiRn9');
  assert.equal(first.iauCode, 'GEM');
  assert.equal(first.solLonDeg, 260.00086);
  assert.equal(first.vGeoKmS, 35.38082);
  assert.equal(first.vInitKmS, 37.05165);
  assert.equal(first.peakAbsMag, 0.06);
  assert.equal(first.htBegKm, 94.4901);
  assert.equal(first.htEndKm, 83.2074);
  assert.equal(first.fParam, 0.782);
  assert.equal(first.massKg, 6.09e-5);
  assert.equal(first.qcDeg, 31.5);
  assert.equal(first.medianFitErrArcsec, 61.31);
  assert.equal(first.begInFov, 1);
  assert.equal(first.endInFov, 1);
  assert.equal(first.fields['Vgeo km/s_sigma'], 0.5387);
  assert.equal(first.fields['HtEnd km_sigma'], 0.04);

  const second = result.trajectories[1];
  assert.equal(second.iauCode, 'HYD');
  assert.equal(second.peakAbsMag, -4.44);
  assert.equal(second.begInFov, 1);
  assert.equal(second.endInFov, 0);
});

