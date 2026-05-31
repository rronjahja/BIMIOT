"use client";

import { Component, type ReactNode } from "react";

type Props = {
    children: ReactNode;
    fallback?: ReactNode;
};

type State = {
    hasError: boolean;
};

// Catches render/lifecycle errors in its children and shows a fallback,
// so one broken subtree (e.g. the 3D viewer) doesn't blank the whole page.
// Note: this does NOT catch async errors from event handlers or promises.
export class ErrorBoundary extends Component<Props, State> {
    state: State = { hasError: false };

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: unknown) {
        // Log for debugging; in production this could report to a service.
        console.error("ErrorBoundary caught:", error);
    }

    // Let the parent reset the boundary (e.g. when the user navigates / retries).
    reset = () => this.setState({ hasError: false });

    render() {
        if (this.state.hasError) {
            return (
                this.props.fallback ?? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                        <p className="text-sm font-medium">Something went wrong here.</p>
                        <p className="text-xs text-muted-foreground">
                            This part of the page failed to load. The rest of the page is still usable.
                        </p>
                        <button
                            onClick={this.reset}
                            className="mt-2 inline-flex h-8 items-center rounded border px-3 text-xs hover:bg-accent"
                        >
                            Try again
                        </button>
                    </div>
                )
            );
        }
        return this.props.children;
    }
}