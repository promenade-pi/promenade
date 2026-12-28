import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';

/**
 * Native views that are fetched when first opened rather than with the app.
 *
 * Together they carry CodeMirror, React Flow and the ELK glue, which nothing
 * on the start screen needs. The Overview, the gallery and the plain tables
 * stay in the main bundle: they are what an artifact opens into.
 */
const loaders: Array<() => Promise<unknown>> = [];

function lazyView<K extends string>(load: () => Promise<Record<K, ComponentType<any>>>, name: K) {
  loaders.push(load);
  return lazy(async () => ({ default: (await load())[name] }));
}

export const DfgView = lazyView(() => import('./views/DfgView'), 'DfgView');
export const CausalNetView = lazyView(() => import('./views/CausalNetView'), 'CausalNetView');
export const PetriNetView = lazyView(() => import('./views/PetriNetView'), 'PetriNetView');
export const AlignmentView = lazyView(() => import('./views/AlignmentView'), 'AlignmentView');
export const ReplayDiagnosticsView = lazyView(() => import('./views/ReplayDiagnosticsView'), 'ReplayDiagnosticsView');
export const OcdfgView = lazyView(() => import('./views/OcdfgView'), 'OcdfgView');
export const OcpnView = lazyView(() => import('./views/OcpnView'), 'OcpnView');
export const ObjectInteractionsView = lazyView(() => import('./views/ObjectInteractionsView'), 'ObjectInteractionsView');
export const ScriptEditor = lazyView(() => import('./views/ScriptEditor'), 'ScriptEditor');
export const NotebookView = lazyView(() => import('./views/NotebookView'), 'NotebookView');
export const TransformEditor = lazyView(() => import('./views/TransformEditor'), 'TransformEditor');
export const ProvenanceView = lazyView(() => import('./views/ProvenanceView'), 'ProvenanceView');

/**
 * Fetches every lazy view once the app is idle.
 *
 * Not only for speed. Chunk names are content-hashed and a deploy replaces
 * them, so a tab left open across a deploy would otherwise fail on the first
 * view it had not opened yet; and a loaded workspace should keep working
 * offline. A failure here is ignored: opening the view tries again.
 */
export function preloadViews() {
  const run = () => { for (const load of loaders) load().catch(() => {}); };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 5000 });
  else setTimeout(run, 1000);
}

/** True for the errors browsers throw when a module chunk cannot be fetched. */
function isChunkError(e: unknown) {
  return /dynamically imported module|preload CSS|importing a module script|module script failed/i.test(String((e as Error)?.message ?? e));
}

/** Catches only a failed chunk; a view's own render errors pass through as before. */
class ChunkErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    if (!isChunkError(this.state.error)) throw this.state.error;
    return (
      <div className="view"><div className="err">
        <p>This view could not be loaded. Promenade may have been updated since this tab was opened, or you may be offline.</p>
        <p>Save any unsaved work in other panels, then reload.</p>
        <button onClick={() => location.reload()}>Reload Promenade</button>
      </div></div>
    );
  }
}

/** Wraps wherever a registered native view is rendered. */
export function ViewBoundary({ children }: { children: ReactNode }) {
  return (
    <ChunkErrorBoundary>
      <Suspense fallback={<div className="view" role="status"><div className="why">Loading view…</div></div>}>
        {children}
      </Suspense>
    </ChunkErrorBoundary>
  );
}
