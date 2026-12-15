import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database access note (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        // plain error message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F5EF] dark:bg-[#14110F] text-[#282521] dark:text-[#F3EDE2]">
          <div className="max-w-lg w-full rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-8 shadow-sm">
            <div className="flex items-center gap-3 text-[#542C32] dark:text-[#D4AC63] mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-2xl font-display font-semibold">Application Notice</h2>
            </div>
            <p className="text-sm leading-relaxed text-[#665E55] dark:text-[#B6ABA0] mb-6">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#542C32] text-white text-sm font-medium hover:bg-[#422126] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
