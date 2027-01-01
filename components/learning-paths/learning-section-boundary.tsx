"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  label: string;
  children: ReactNode;
};

type State = {
  error: (Error & { digest?: string }) | null;
};

export default class LearningSectionBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Learning section render error:", {
      section: this.props.label,
      digest: (error as Error & { digest?: string }).digest ?? null,
      error,
      componentStack: info.componentStack,
    });
  }

  render() {
    if (this.state.error) {
      const digest = this.state.error.digest;
      return (
        <section className="route-state" role="alert">
          <h2>خطا در بخش {this.props.label}</h2>
          <p>این بخش هنگام نمایش با خطا مواجه شد. سایر بخش‌های صفحه در دسترس می‌مانند.</p>
          {digest ? (
            <p dir="ltr">
              شناسه خطا: <code>{digest}</code>
            </p>
          ) : null}
          <button
            className="button button-primary"
            type="button"
            onClick={() => this.setState({ error: null })}
          >
            تلاش دوباره
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
