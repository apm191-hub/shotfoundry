import { Component, type ReactNode } from 'react'

interface SceneBoundaryProps {
  /** Shown in place of the 3D scene when it cannot run. */
  fallback: ReactNode
  /** Called once when the scene fails, so the controls around it can go too. */
  onFail: () => void
  children: ReactNode
}

/**
 * Catches a 3D scene that cannot start, such as a browser with WebGL switched
 * off or a failed download of the 3D code, and shows the fallback instead.
 */
export class SceneBoundary extends Component<SceneBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail()
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
