export interface WorkspaceDataset {
  url: string;
  fileName: string;
}

const assetUrl = (fileName: string): string => {
  const base = import.meta.env.BASE_URL ?? './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/aistudio/${fileName}`;
};

/**
 * Real GMN trajectory summary files attached by the user in this workspace.
 * Loaded directly from public/assets/aistudio/ via BASE_URL so both root and
 * GitHub Pages subpath deployments resolve cleanly — never fabricated or mocked.
 */
export const WORKSPACE_DATASETS: WorkspaceDataset[] = [
  {
    url: assetUrl('traj_summary_20261212_solrange_260.0-261.0.txt'),
    fileName: 'traj_summary_20261212_solrange_260.0-261.0.txt',
  },
  {
    url: assetUrl('traj_summary_20261213_solrange_261.0-262.0.txt'),
    fileName: 'traj_summary_20261213_solrange_261.0-262.0.txt',
  },
  {
    url: assetUrl('traj_summary_20261214_solrange_262.0-263.0.txt'),
    fileName: 'traj_summary_20261214_solrange_262.0-263.0.txt',
  },
  {
    url: assetUrl('traj_summary_20261215_solrange_263.0-264.0.txt'),
    fileName: 'traj_summary_20261215_solrange_263.0-264.0.txt',
  },
];
