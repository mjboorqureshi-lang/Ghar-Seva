import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Something went wrong.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F9F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-[#E1EBE4] bg-white p-7 text-center space-y-4 shadow-sm">
            <h2 className="font-display text-xl font-bold text-[#10231B]">
              Connection or Permission Issue
            </h2>
            <p className="text-sm text-[#4B6358] leading-relaxed">
              Please refresh the page or sign in again to continue using Ghar Seva.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#047857] transition-colors"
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
