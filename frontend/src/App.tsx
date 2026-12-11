import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Loading } from './components/QueryState'
import { Layout } from './components/Layout'
import Landing from './pages/Landing'
import NotFound from './pages/NotFound'

// Inner pages load on demand, so the first visit downloads less JavaScript (charts live there).
const Analytics = lazy(() => import('./pages/Analytics'))
const Classify = lazy(() => import('./pages/Classify'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Dataset = lazy(() => import('./pages/Dataset'))
const Explain = lazy(() => import('./pages/Explain'))
const Methodology = lazy(() => import('./pages/Methodology'))
const Performance = lazy(() => import('./pages/Performance'))
// Dev-only test page for GeneBot (G1); left out of production builds.
const GeneBotLab = import.meta.env.DEV ? lazy(() => import('./pages/GeneBotLab')) : null

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="dataset" element={<Dataset />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="performance" element={<Performance />} />
        <Route path="classify" element={<Classify />} />
        <Route path="explain" element={<Explain />} />
        <Route path="methodology" element={<Methodology />} />
        {GeneBotLab && <Route path="genebot-lab" element={<GeneBotLab />} />}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
