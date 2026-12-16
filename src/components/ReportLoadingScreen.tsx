interface ReportLoadingScreenProps {
  loadedDatasets: number;
  totalDatasets: number;
}

export function ReportLoadingScreen({
  loadedDatasets,
  totalDatasets,
}: ReportLoadingScreenProps) {
  const progress = Math.round((loadedDatasets / Math.max(totalDatasets, 1)) * 100);

  return (
    <main className="report-loading-screen" aria-live="polite" aria-busy="true">
      <div className="report-loading-stars" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => (
          <span key={index} />
        ))}
      </div>

      <div className="report-loading-content">
        <div className="meteor-loader" aria-hidden="true">
          <span className="meteor-loader__trail meteor-loader__trail--wide" />
          <span className="meteor-loader__trail meteor-loader__trail--middle" />
          <span className="meteor-loader__meteor" />
        </div>

        <div className="report-loading-copy">
          <span className="report-loading-kicker">GLOBAL METEOR NETWORK</span>
          <h1>2026 Geminid Meteor Report</h1>
          <p>Analyzing trajectory data from December 12–15, 2026</p>
        </div>

        <div className="report-loading-progress">
          <div className="report-loading-progress__track">
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="report-loading-progress__labels">
            <span>Loading and parsing nightly datasets</span>
            <span className="font-mono">
              {loadedDatasets}/{totalDatasets}
            </span>
          </div>
        </div>
      </div>

      <p className="report-loading-footnote">Scientific analysis · Local browser processing</p>
    </main>
  );
}
