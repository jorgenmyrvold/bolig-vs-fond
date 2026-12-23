import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <p role="alert">
        Noe gikk galt. <a href={window.location.pathname} onClick={() => window.history.replaceState(null, '', window.location.pathname)}>Start på nytt</a>
      </p>
    )
  }
}
