import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Plus, SlidersHorizontal, X } from 'lucide-react';
import type { LoadedFileInfo, MeteorTrajectory, QCFilters } from './types/gmn';
import { mergeTrajectoryBatches, parseGmnFile } from './utils/gmnParser';
import { WORKSPACE_DATASETS } from './utils/workspaceDatasets';
import {
  computeAblationScatter,
  computeActivityProfile,
  computeDatasetKPIs,
  computeFParamDistribution,
  computeLuminosityDistribution,
  DEFAULT_QC_FILTERS,
  filterTrajectories,
  getShowerSummary,
} from './utils/analytics';
import { DropzoneView } from './components/DropzoneView';
import { QcSidebar } from './components/QcSidebar';
import { KpiStrip } from './components/KpiStrip';
import { LuminosityChart } from './components/LuminosityChart';
import { ActivityChart } from './components/ActivityChart';
import { AblationChart } from './components/AblationChart';
import { FParamChart } from './components/FParamChart';
import { TrajectoryTable } from './components/TrajectoryTable';
import { ReportLoadingScreen } from './components/ReportLoadingScreen';

export default function App() {
  const [trajectories, setTrajectories] = useState<MeteorTrajectory[]>([]);
  const [loadedFiles, setLoadedFiles] = useState<LoadedFileInfo[]>([]);
  const [filters, setFilters] = useState<QCFilters>(DEFAULT_QC_FILTERS);
  const [isParsing, setIsParsing] = useState(WORKSPACE_DATASETS.length > 0);
  const [errors, setErrors] = useState<string[]>([]);
  const [loadedDatasetCount, setLoadedDatasetCount] = useState(0);
  const [isDraggingOverlay, setIsDraggingOverlay] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Chart-level interactive parameters
  const [fitFaintMag, setFitFaintMag] = useState<number>(-1.0);
  const [fitBrightMag, setFitBrightMag] = useState<number>(-4.5);
  const [activityAxisMode, setActivityAxisMode] = useState<'solLon' | 'utcHour'>('solLon');

  const addFilesInputRef = useRef<HTMLInputElement | null>(null);

  const loadWorkspaceDatasets = useCallback(async () => {
    if (WORKSPACE_DATASETS.length === 0) return;
    setIsParsing(true);
    setErrors([]);
    setLoadedDatasetCount(0);

    const parseErrors: string[] = [];
    const parsedBatch: ReturnType<typeof parseGmnFile>[] = [];

    for (const ds of WORKSPACE_DATASETS) {
      try {
        const res = await fetch(ds.url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${ds.fileName}`);
        }
        const text = await res.text();
        parsedBatch.push(parseGmnFile(text, ds.fileName, text.length));
        setLoadedDatasetCount((count) => count + 1);
      } catch (err) {
        const message = err instanceof Error ? err.message : `Failed to load ${ds.fileName}`;
        parseErrors.push(message);
      }
    }

    if (parsedBatch.length > 0) {
      setTrajectories((prevTraj) => {
        const { merged, addedFileInfos } = mergeTrajectoryBatches(prevTraj, parsedBatch);
        setLoadedFiles((prevFiles) => [...prevFiles, ...addedFileInfos]);
        return merged;
      });
    }

    if (parseErrors.length > 0) {
      setErrors(parseErrors);
    }

    setIsParsing(false);
  }, []);

  useEffect(() => {
    if (WORKSPACE_DATASETS.length > 0) {
      void loadWorkspaceDatasets();
    }
  }, [loadWorkspaceDatasets]);

  const handleFilesSelected = useCallback(async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsParsing(true);
    setErrors([]);

    const parseErrors: string[] = [];
    const parsedBatch: ReturnType<typeof parseGmnFile>[] = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const result = parseGmnFile(text, file.name, file.size);
        parsedBatch.push(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : `Failed to parse ${file.name}`;
        parseErrors.push(message);
      }
    }

    if (parsedBatch.length > 0) {
      setTrajectories((prevTraj) => {
        const { merged, addedFileInfos } = mergeTrajectoryBatches(prevTraj, parsedBatch);
        setLoadedFiles((prevFiles) => [...prevFiles, ...addedFileInfos]);
        return merged;
      });
    }

    if (parseErrors.length > 0) {
      setErrors(parseErrors);
    }

    setIsParsing(false);
  }, []);

  const handleClearDataset = useCallback(() => {
    setTrajectories([]);
    setLoadedFiles([]);
    setFilters(DEFAULT_QC_FILTERS);
    setErrors([]);
    setFitFaintMag(-1.0);
    setFitBrightMag(-4.5);
    setActivityAxisMode('solLon');
    setMobileFiltersOpen(false);
  }, []);

  const showers = useMemo(() => getShowerSummary(trajectories), [trajectories]);

  const filteredTrajectories = useMemo(
    () => filterTrajectories(trajectories, filters),
    [trajectories, filters]
  );

  const { bins: luminosityBins, fit: populationIndexFit } = useMemo(
    () => computeLuminosityDistribution(filteredTrajectories, fitFaintMag, fitBrightMag),
    [filteredTrajectories, fitFaintMag, fitBrightMag]
  );

  const activityBins = useMemo(
    () => computeActivityProfile(filteredTrajectories, activityAxisMode),
    [filteredTrajectories, activityAxisMode]
  );

  const ablationPoints = useMemo(
    () => computeAblationScatter(filteredTrajectories),
    [filteredTrajectories]
  );

  const fParamData = useMemo(
    () => computeFParamDistribution(filteredTrajectories),
    [filteredTrajectories]
  );

  const kpis = useMemo(
    () => computeDatasetKPIs(filteredTrajectories, populationIndexFit),
    [filteredTrajectories, populationIndexFit]
  );

  if (isParsing && trajectories.length === 0 && errors.length === 0) {
    return (
      <ReportLoadingScreen
        loadedDatasets={loadedDatasetCount}
        totalDatasets={WORKSPACE_DATASETS.length}
      />
    );
  }

  // Strict initial empty state when no files loaded (or after Clear Dataset)
  if (trajectories.length === 0) {
    return (
      <DropzoneView
        onFilesSelected={handleFilesSelected}
        isParsing={isParsing}
        errorMessages={errors}
        attachedDatasetCount={WORKSPACE_DATASETS.length}
        onLoadAttachedDatasets={loadWorkspaceDatasets}
      />
    );
  }

  const handleWorkspaceDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingOverlay) setIsDraggingOverlay(true);
  };

  const handleWorkspaceDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingOverlay(false);
  };

  const handleWorkspaceDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOverlay(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={handleWorkspaceDragOver}
      onDragLeave={handleWorkspaceDragLeave}
      onDrop={handleWorkspaceDrop}
      className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col relative"
    >
      {/* Drag-to-append overlay when files are dragged onto an active workspace */}
      {isDraggingOverlay && (
        <div className="fixed inset-0 z-50 bg-[#0B0F19]/85 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-xl border-2 border-dashed border-emerald-400 bg-[#111827] px-10 py-8 text-center space-y-2">
            <p className="text-lg font-semibold text-emerald-300">
              Drop GMN files to merge into active dataset
            </p>
            <p className="text-xs font-mono text-slate-400">
              Duplicates will be skipped automatically by unique trajectory identifier
            </p>
          </div>
        </div>
      )}

      {/* Hidden multi-file input for appending files */}
      <input
        ref={addFilesInputRef}
        type="file"
        multiple
        accept=".txt,.csv,text/plain,text/csv"
        aria-label="Add additional GMN trajectory files"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
        className="sr-only"
      />

      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0F19]/95 backdrop-blur-xs border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-8">
        <span className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          Geminid 2026 · Dec 12–15
        </span>

        <nav
          aria-label="Dashboard sections"
          className="hidden md:flex items-center gap-6 text-sm text-slate-400"
        >
          <a
            href="#overview"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Overview
          </a>
          <a
            href="#luminosity"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Luminosity
          </a>
          <a
            href="#activity"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Activity
          </a>
          <a
            href="#ablation"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Ablation
          </a>
          <a
            href="#events"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Events
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isParsing}
            onClick={() => addFilesInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {isParsing ? 'Merging...' : 'Add Files'}
          </button>
        </div>
      </header>

      {/* Mobile QC Filter Drawer Trigger Bar */}
      <div className="lg:hidden border-b border-slate-800 bg-[#111827] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="text-xs font-mono tabular-nums text-slate-300">
          <span className="text-emerald-400 font-semibold">
            {filteredTrajectories.length.toLocaleString()}
          </span>{' '}
          / {trajectories.length.toLocaleString()} trajectories
        </div>
        <button
          type="button"
          aria-expanded={mobileFiltersOpen}
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#0B0F19] text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
          {mobileFiltersOpen ? 'Hide Filters' : 'QC Filters'}
        </button>
      </div>

      {/* Main Split Console Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Desktop Always-Visible Sidebar / Mobile Collapsible Sidebar */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto`}>
          <QcSidebar
            filters={filters}
            onChange={setFilters}
            showers={showers}
            totalCount={trajectories.length}
            filteredCount={filteredTrajectories.length}
            loadedFiles={loadedFiles}
            onClearDataset={handleClearDataset}
          />
        </div>

        {/* Main Analytical Canvas */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          {errors.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 font-mono">
                  {errors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss error alert"
                onClick={() => setErrors([])}
                className="text-amber-300 hover:text-amber-100 p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. KPI Summary Strip */}
          <KpiStrip kpis={kpis} totalLoaded={trajectories.length} />

          {/* Zero-Matches Helper Banner */}
          {filteredTrajectories.length === 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-amber-300">
                  Zero trajectories pass the current QC filters
                </h3>
                <p className="text-xs text-amber-200/80">
                  Relax Peak AbsMag, FOV completeness, Qc convergence angle, or MedianFitErr to
                  inspect events from the {trajectories.length.toLocaleString()} loaded records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFilters({ ...DEFAULT_QC_FILTERS })}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Reset QC Filters
              </button>
            </div>
          )}

          {/* 2. Chart 1: Luminosity Frequency Distribution & Population Index */}
          <LuminosityChart
            bins={luminosityBins}
            fit={populationIndexFit}
            fitFaintMag={fitFaintMag}
            fitBrightMag={fitBrightMag}
            onChangeFitRange={(faint, bright) => {
              setFitFaintMag(faint);
              setFitBrightMag(bright);
            }}
          />

          {/* 3. Chart 2: Activity Profile by Solar Longitude & UTC Time */}
          <ActivityChart
            bins={activityBins}
            axisMode={activityAxisMode}
            onChangeAxisMode={setActivityAxisMode}
          />

          {/* 4. Charts 3 & 4 Side-by-Side */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            <AblationChart points={ablationPoints} />
            <FParamChart
              bins={fParamData.bins}
              regularMedian={fParamData.regularMedian}
              fireballMedian={fParamData.fireballMedian}
              regularTotal={fParamData.regularTotal}
              fireballTotal={fParamData.fireballTotal}
            />
          </div>

          {/* 5. Sortable Paginated Data Table & CSV Export */}
          <TrajectoryTable trajectories={filteredTrajectories} />
        </main>
      </div>
    </div>
  );
}
