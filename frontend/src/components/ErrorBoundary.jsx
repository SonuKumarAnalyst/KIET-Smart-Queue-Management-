import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ error });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] p-6">
          <div className="cf-card max-w-md w-full p-8 text-center">
            <div className="w-14 h-14 bg-[var(--status-danger-bg)] text-[var(--status-danger)] rounded-2xl flex items-center justify-center mx-auto mb-5">
              <AlertTriangle size={26} />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#F36621]">
              KIET CampusFlow
            </p>
            <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              We encountered an unexpected error while rendering this workspace.
            </p>

            {this.state.error && (
              <div className="mt-5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3 text-left overflow-auto max-h-36">
                <p className="font-mono text-xs text-[var(--status-danger)] break-words">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary w-full mt-6"
            >
              <RefreshCw size={16} />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
