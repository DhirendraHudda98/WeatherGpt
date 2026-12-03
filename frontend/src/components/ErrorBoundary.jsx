import React from "react";

/**
 * React ErrorBoundary around routes with a friendly retry UI.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected rendering error occurred.",
    };
  }

  componentDidCatch(error, info) {
    if (typeof console !== "undefined") {
      console.error("WeatherGPT UI ErrorBoundary caught:", error, info?.componentStack);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="glass-card p-8 max-w-lg mx-auto my-10 text-center space-y-4 border border-rose-500/40"
        >
          <h2 className="text-xl font-black text-rose-300">Something went wrong</h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            {this.state.message}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button type="button" onClick={this.handleRetry} className="btn-primary text-xs px-4 py-2">
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-secondary text-xs px-4 py-2"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
