import test from 'node:test';
import assert from 'node:assert/strict';
import type { MeteorTrajectory } from '../types/gmn';
import {
  buildFilteredCsv,
  computeActivityProfile,
  computeDatasetKPIs,
  computeFParamDistribution,
  computeLuminosityDistribution,
  DEFAULT_QC_FILTERS,
  filterTrajectories,
} from './analytics';

function makeTraj(overrides: Partial<MeteorTrajectory> & { id: string }): MeteorTrajectory {
  return {
    sourceFile: 'test.txt',
    utcTime: '2025-12-14 02:00:00.000000',
    utcMs: Date.UTC(2025, 11, 14, 2, 0, 0),
    utcHourKey: '2025-12-14 02:00',
    iauCode: 'GEM',
    solLonDeg: 262.15,
    peakAbsMag: -2.0,
    htBegKm: 98.0,
    htEndKm: 62.0,
    vInitKmS: 36.0,
    vGeoKmS: 34.2,
    qcDeg: 25.0,
    medianFitErrArcsec: 40.0,
    fParam: 0.55,
    massKg: 0.002,
    tisserandJ: 2.1,
    begInFov: 1,
    endInFov: 1,
    numStations: 3,
    participatingStations: 'US0001,US0002',
    fields: {},
    ...overrides,
  };
}

test('filterTrajectories enforces shower, fireball threshold, FOV, Qc, and MedianFitErr', () => {
  const data = [
    makeTraj({ id: '1', iauCode: 'GEM', peakAbsMag: -5.2, begInFov: 1, endInFov: 1, qcDeg: 30, medianFitErrArcsec: 50 }),
    makeTraj({ id: '2', iauCode: 'GEM', peakAbsMag: -1.5, begInFov: 1, endInFov: 0, qcDeg: 30, medianFitErrArcsec: 50 }),
    makeTraj({ id: '3', iauCode: '...', peakAbsMag: -4.5, begInFov: 1, endInFov: 1, qcDeg: 10, medianFitErrArcsec: 50 }),
    makeTraj({ id: '4', iauCode: 'GEM', peakAbsMag: -3.0, begInFov: 1, endInFov: 1, qcDeg: 20, medianFitErrArcsec: 150 }),
  ];

  // Default QC: full FOV, Qc >= 15, FitErr <= 120
  const def = filterTrajectories(data, DEFAULT_QC_FILTERS);
  assert.deepEqual(def.map((d) => d.id), ['1']);

  // Relax FOV & Qc & FitErr
  const relaxed = filterTrajectories(data, {
    ...DEFAULT_QC_FILTERS,
    requireFullFov: false,
    minQcDeg: 5,
    maxMedianFitErr: 200,
  });
  assert.equal(relaxed.length, 4);

  // Fireballs only + GEM only
  const gemFireballs = filterTrajectories(data, {
    ...DEFAULT_QC_FILTERS,
    selectedShowers: ['GEM'],
    fireballsOnly: true,
    requireFullFov: false,
    minQcDeg: 0,
    maxMedianFitErr: 200,
  });
  assert.deepEqual(gemFireballs.map((d) => d.id), ['1']);
});

test('computeLuminosityDistribution derives exact OLS population index r = 10^slope', () => {
  // Construct synthetic cumulative distribution N(<= M) = 10 * 2.5^(M + 5)
  // At M = -4.5 -> N = 16, M = -4.0 -> 25, M = -3.5 -> 40, ..., M = -1.0 -> 395
  // True population index r = 2.5 => slope = log10(2.5) ≈ 0.39794
  const edges = [-4.5, -4.0, -3.5, -3.0, -2.5, -2.0, -1.5, -1.0];
  const targetCum = edges.map((m) => Math.round(10 * Math.pow(2.5, m + 5)));
  const trajectories: MeteorTrajectory[] = [];
  let prev = 0;
  let seq = 0;

  for (let i = 0; i < edges.length; i++) {
    const delta = targetCum[i] - prev;
    prev = targetCum[i];
    for (let k = 0; k < delta; k++) {
      // Place slightly below edge so it lands inside (edge - 0.5, edge]
      trajectories.push(makeTraj({ id: `m-${seq++}`, peakAbsMag: edges[i] - 0.1 }));
    }
  }

  const { fit } = computeLuminosityDistribution(trajectories, -1.0, -4.5);
  assert.ok(fit !== null);
  assert.ok(Math.abs(fit.r - 2.5) < 0.05, `Expected r ≈ 2.5, got ${fit.r}`);
  assert.ok(fit.rSquared > 0.995, `Expected R^2 > 0.995, got ${fit.rSquared}`);
});

test('computeActivityProfile bins by 0.1 deg Sol lon and by UTC hour with fireball counts', () => {
  const data = [
    makeTraj({ id: 'a', solLonDeg: 262.12, peakAbsMag: -5.0, utcMs: Date.UTC(2025, 11, 14, 1, 10), utcHourKey: '2025-12-14 01:00' }),
    makeTraj({ id: 'b', solLonDeg: 262.18, peakAbsMag: -1.0, utcMs: Date.UTC(2025, 11, 14, 1, 45), utcHourKey: '2025-12-14 01:00' }),
    makeTraj({ id: 'c', solLonDeg: 262.35, peakAbsMag: -4.2, utcMs: Date.UTC(2025, 11, 14, 3, 5), utcHourKey: '2025-12-14 03:00' }),
  ];

  const bySol = computeActivityProfile(data, 'solLon');
  assert.equal(bySol.length, 3); // 262.1, 262.2 (gap=0), 262.3
  assert.equal(bySol[0].totalCount, 2);
  assert.equal(bySol[0].fireballCount, 1);
  assert.equal(bySol[1].totalCount, 0);
  assert.equal(bySol[2].totalCount, 1);
  assert.equal(bySol[2].fireballCount, 1);

  const byUtc = computeActivityProfile(data, 'utcHour');
  assert.equal(byUtc.length, 3); // 01h, 02h (gap=0), 03h
  assert.equal(byUtc[0].totalCount, 2);
  assert.equal(byUtc[1].totalCount, 0);
  assert.equal(byUtc[2].fireballCount, 1);
});

test('computeFParamDistribution separates regular meteors and fireballs and computes medians', () => {
  const data = [
    makeTraj({ id: '1', peakAbsMag: -1.0, fParam: 0.30 }),
    makeTraj({ id: '2', peakAbsMag: -2.0, fParam: 0.40 }),
    makeTraj({ id: '3', peakAbsMag: -5.0, fParam: 0.72 }),
    makeTraj({ id: '4', peakAbsMag: -6.0, fParam: 0.80 }),
  ];
  const dist = computeFParamDistribution(data);
  assert.equal(dist.regularTotal, 2);
  assert.equal(dist.fireballTotal, 2);
  assert.ok(Math.abs((dist.regularMedian ?? 0) - 0.35) < 1e-6);
  assert.ok(Math.abs((dist.fireballMedian ?? 0) - 0.76) < 1e-6);
});

test('computeDatasetKPIs and buildFilteredCsv return accurate summaries', () => {
  const data = [
    makeTraj({ id: 'bright', peakAbsMag: -7.1, htEndKm: 31.4, vInitKmS: 36.2, participatingStations: 'US01,US02' }),
    makeTraj({ id: 'faint', peakAbsMag: 0.5, htEndKm: 78.2, vInitKmS: 35.1 }),
  ];
  const kpis = computeDatasetKPIs(data, null);
  assert.equal(kpis.totalValid, 2);
  assert.equal(kpis.fireballCount, 1);
  assert.equal(kpis.fireballRatioPct, 50);
  assert.equal(kpis.brightestEvent?.id, 'bright');
  assert.equal(kpis.deepestEvent?.id, 'bright');

  const csv = buildFilteredCsv(data);
  assert.ok(csv.includes('"Mass, tau = 0.7% (kg)"'));
  assert.ok(csv.includes('"US01,US02"'));
});
