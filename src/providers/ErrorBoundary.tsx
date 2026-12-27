import { Component, type ErrorInfo, type ReactNode } from "react";
import { StatusOverlay } from "@/components/molecules/StatusOverlay";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message?: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Midnight Botanical runtime error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <StatusOverlay
          status="error"
          errorMessage={this.state.message}
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}
