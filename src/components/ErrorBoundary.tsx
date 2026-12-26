import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Fallback UI keeps the menu playable even if WebGL fails
  }

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="fixed inset-0 flex items-center justify-center bg-[#090b12] text-[#e8dfd0]">
            <div className="text-center">
              <p className="font-display text-lg tracking-[0.2em] text-[#e6bf72]">
                RENDERER UNAVAILABLE
              </p>
              <p className="mt-2 text-sm text-[#a69c8c]">
                WebGL could not initialize in this browser context.
              </p>
            </div>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
