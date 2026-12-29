import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let parsedMessage = error.message || 'حدث خطأ غير متوقع أثناء تحميل البيانات.';
    try {
      const json = JSON.parse(error.message) as { error?: string; path?: string; operationType?: string };
      if (json.error) {
        parsedMessage = `تعذر إتمام العملية (${json.operationType ?? 'read'} على ${json.path ?? 'البيانات'}): ${json.error}`;
      }
    } catch {
      // Keep raw error message
    }
    return { hasError: true, message: parsedMessage };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-travertine text-ink-dark flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-ivory-card border border-terracotta rounded-2xl p-8 flex flex-col gap-5">
            <div className="flex items-center gap-3 text-terracotta">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="font-headline text-xl font-bold text-ink-dark">تعذر إتمام الطلب</h2>
            </div>
            <p className="text-sm text-ink-mid leading-relaxed break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap self-start"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
