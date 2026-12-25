import { Component, type ErrorInfo, type ReactNode } from 'react'

interface SceneBoundaryProps {
  children: ReactNode
  onError: () => void
}

interface SceneBoundaryState {
  failed: boolean
}

export class SceneBoundary extends Component<SceneBoundaryProps, SceneBoundaryState> {
  state: SceneBoundaryState = { failed: false }

  static getDerivedStateFromError(): SceneBoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.warn('Panggung 3D gagal dimuat; beralih ke fallback statis.', error, info)
    }
    this.props.onError()
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}
