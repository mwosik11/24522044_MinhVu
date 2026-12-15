import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../lib/observability';
import { ErrorFallback } from './ErrorFallback';

interface State {
  failed: boolean;
}

/** Class component on purpose: React still has no hook for render errors. Reports to Sentry once. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError(error, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.failed ? <ErrorFallback message="Đã xảy ra lỗi khi hiển thị trang. Lỗi đã được ghi nhận." /> : this.props.children;
  }
}