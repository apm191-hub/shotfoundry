import { lazy, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { LatestShotPage } from './pages/LatestShotPage'
import { ShotPage } from './pages/ShotPage'
import { ShotProvider } from './state/ShotProvider'

// The charting code loads apart from the first page.
const loadPerformance = () => import('./pages/PerformancePage')
const loadMetric = () => import('./pages/MetricPage')
const loadShare = () => import('./pages/SharePage')
const PerformancePage = lazy(loadPerformance)
const MetricPage = lazy(loadMetric)
const SharePage = lazy(loadShare)

export default function App() {
  // Fetch the other pages once the first one has settled, so they open without a wait.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPerformance()
      void loadMetric()
      void loadShare()
    }, 2000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <ShotProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<LatestShotPage />} />
            <Route path="performance" element={<PerformancePage />} />
            <Route path="performance/shots/:number" element={<ShotPage />} />
            <Route path="performance/:slug" element={<MetricPage />} />
            <Route path="share" element={<SharePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </ShotProvider>
  )
}
