import { Route, Routes } from 'react-router-dom'
import { Home } from '@/features/home/Home'
export const App = () => (
  <Routes>
    <Route path="/" element={<Home />} />
  </Routes>
)
