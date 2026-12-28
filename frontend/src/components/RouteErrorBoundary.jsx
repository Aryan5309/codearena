import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Top-level error boundary preventing blank screens on runtime errors or stale lazy-chunk loads.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error details are intentionally withheld from end-user UI.
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[50vh] items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-xl border border-[#E6E0D6] bg-white p-7 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold tracking-[-0.02em] text-[#18181B]">
              Something went wrong
            </h1>
            <p className="mt-2 font-sans text-sm leading-relaxed text-[#57534E]">
              This view failed to load. Refresh the page to continue with the latest version of CodeArena.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#D95D24]"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
