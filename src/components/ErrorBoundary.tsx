import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[TermLab] Uncaught error:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="sky-focal-card max-w-md rounded-2xl p-6 font-mono text-sm">
            <p className="text-[0.64rem] uppercase tracking-[0.22em] text-rose-500">
              fatal error
            </p>
            <p className="mt-3 leading-7 text-zinc-300">
              Something went wrong while rendering the terminal.
            </p>
            <p className="mt-2 break-words rounded-md border border-white/[0.06] bg-[#0a0d15] px-3 py-2 text-[0.72rem] leading-6 text-zinc-500">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-sky-400 px-3 py-1.5 text-[0.68rem] font-semibold text-slate-950 transition-opacity hover:opacity-90"
            >
              [reload session]
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
