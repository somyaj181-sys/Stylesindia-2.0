import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('StylesIndia UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string; operationType?: string };
        if (parsed.error) {
          displayDetail = `We could not complete your ${parsed.operationType || 'data'} request: ${parsed.error}`;
        }
      } catch {
        // Keep plain error message
      }

      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2C1E18] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6DCCE] p-8 text-center">
            <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">StylesIndia Atelier</p>
            <h1 className="font-serif text-3xl text-[#2C1E18] mb-3">Something paused unexpectedly</h1>
            <p className="text-sm text-[#6B584C] leading-relaxed mb-6">{displayDetail}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.hash = '#/';
              }}
              className="px-6 py-2.5 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
