import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import Analytics from './pages/Analytics'
import Classify from './pages/Classify'
import Dashboard from './pages/Dashboard'
import Dataset from './pages/Dataset'
import Explain from './pages/Explain'
import Landing from './pages/Landing'
import Methodology from './pages/Methodology'
import NotFound from './pages/NotFound'
import Performance from './pages/Performance'

export default function App() {
  return (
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
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
