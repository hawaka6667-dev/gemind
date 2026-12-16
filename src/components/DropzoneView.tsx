import React, { useRef, useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Upload } from 'lucide-react';

interface DropzoneViewProps {
  onFilesSelected: (files: FileList | File[]) => void;
  isParsing: boolean;
  errorMessages: string[];
  attachedDatasetCount?: number;
  onLoadAttachedDatasets?: () => void;
}

export function DropzoneView({
  onFilesSelected,
  isParsing,
  errorMessages,
  attachedDatasetCount = 0,
  onLoadAttachedDatasets,
}: DropzoneViewProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/90 bg-[#0B0F19]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <span className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            Geminid 2026
          </span>
          <span className="hidden sm:inline text-xs text-slate-400 font-mono whitespace-nowrap">
            GMN data · 2026-12-12 to 2026-12-15
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-4xl space-y-8">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 [text-wrap:balance]">
              2026 Geminid Meteor Scientific Analysis Report
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Interactive report for the Global Meteor Network observation window from
              December 12–15, 2026. Load one or more GMN summary datasets to inspect luminosity
              frequency distributions, population indices, solar-longitude activity profiles,
              atmospheric penetration depths, and light-curve skewness locally in your browser.
            </p>
          </div>

          {errorMessages.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex items-start gap-3"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-amber-300">Unable to parse selected file</p>
                {errorMessages.map((msg, idx) => (
                  <p key={idx} className="text-xs text-amber-200/90 font-mono">
                    {msg}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border bg-[#111827] p-8 sm:p-10 transition-colors duration-150 ${
              isDragActive
                ? 'border-emerald-400 bg-emerald-500/5'
                : 'border-slate-800 hover:border-slate-700'
            }`}
          >
            <input
              ref={inputRef}
              id="gmn-file-input"
              type="file"
              multiple
              accept=".txt,.csv,text/plain,text/csv"
              onChange={handleInputChange}
              className="sr-only"
              aria-label="Upload GMN trajectory summary files"
            />

            <div className="flex flex-col items-center text-center space-y-5 pb-8 border-b border-slate-800">
              <div
                className={`w-12 h-12 rounded-lg border flex items-center justify-center transition-colors ${
                  isDragActive
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-[#0B0F19] text-emerald-400'
                }`}
              >
                <Upload className="w-5 h-5" />
              </div>

              <div className="space-y-2 max-w-lg">
                <h2 className="text-lg font-semibold text-slate-100">
                  Drop GMN <code className="font-mono text-emerald-400">traj_summary_*.txt</code>{' '}
                  or <code className="font-mono text-emerald-400">.csv</code> files here
                </h2>
                <p className="text-sm text-slate-400">
                  Select multiple nightly or monthly files (for example, Dec 12–15) to merge and
                  deduplicate trajectories automatically by unique trajectory identifier.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={isParsing}
                  onClick={() => inputRef.current?.click()}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-50"
                >
                  {isParsing ? 'Loading & Parsing GMN Dataset...' : 'Select GMN Files'}
                </button>
                {attachedDatasetCount > 0 && onLoadAttachedDatasets && !isParsing && (
                  <button
                    type="button"
                    onClick={onLoadAttachedDatasets}
                    className="px-4 py-2.5 rounded-lg border border-slate-700 bg-[#0B0F19] hover:border-emerald-500/60 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reload Attached {attachedDatasetCount === 1 ? 'File' : 'Files'} ({attachedDatasetCount})
                  </button>
                )}
              </div>
              <span className="text-xs text-slate-400 font-mono">
                Supports 1-row &amp; 2-row GMN semicolon .txt · RFC-4180 .csv · 100% local processing
              </span>
            </div>

            {/* Compact Schema Reference Note inside dropzone */}
            <div className="pt-6 space-y-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <FileSpreadsheet className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Expected GMN Semicolon-Delimited Schema Reference</span>
                </div>
                <span className="text-xs font-mono text-slate-400">
                  Duplicate <code className="text-amber-300">+/- sigma</code> columns auto-renamed
                  to <code className="text-slate-300">&lt;Metric&gt;_sigma</code>
                </span>
              </div>

              <div className="rounded-lg bg-[#0B0F19] border border-slate-800/90 p-4">
                <pre className="text-xs font-mono leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
                  <span className="text-slate-500">
                    # Summary generated on: YYYY-MM-DD HH:MM:SS UTC
                  </span>
                  {'\n'}
                  <span className="text-emerald-400">
                    # Unique trajectory identifier; Beginning UTC Time; IAU code; Sol lon (deg);
                    Vgeo (km/s); +/- sigma; Vinit (km/s); Peak AbsMag; HtBeg (km); HtEnd (km); Qc
                    (deg); MedianFitErr (arcsec); F param; Mass, tau = 0.7% (kg); TisserandJ; Beg in
                    FOV; End in FOV; Participating stations
                  </span>
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-400">
                <div>
                  <span className="text-slate-200 font-medium">Header extraction:</span> Detects
                  the final <code className="font-mono text-slate-300">#</code>-prefixed column
                  header line and auto-detects <code className="font-mono text-slate-300">;</code>{' '}
                  or <code className="font-mono text-slate-300">,</code>.
                </div>
                <div>
                  <span className="text-slate-200 font-medium">Missing values:</span> Parses{' '}
                  <code className="font-mono text-slate-300">nan</code>, blank cells, and{' '}
                  <code className="font-mono text-slate-300">...</code> safely as{' '}
                  <code className="font-mono text-slate-300">null</code> without dropping valid
                  rows.
                </div>
                <div>
                  <span className="text-slate-200 font-medium">Fireball convention:</span>{' '}
                  Standard IAU threshold <code className="font-mono text-amber-400">Peak AbsMag &le; -4.0</code>{' '}
                  and meteorite dark-flight line at <code className="font-mono text-amber-400">35 km</code>.
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
