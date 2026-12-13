import { Route, Routes } from 'react-router'
import { RequireAuth } from '@/context/AuthContext'
import LandingPage from '@/pages/LandingPage'
import AuthPage from '@/pages/AuthPage'
import StudentDashboard from '@/pages/StudentDashboard'
import MentorDashboard from '@/pages/MentorDashboard'
import MentorDetail from '@/pages/MentorDetail'
import ProofPage from '@/pages/ProofPage'
import NotFound from '@/pages/NotFound'
import { SupportWidget } from '@/components/SupportWidget'

export default function App() {
  return (
    <>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route path="/student" element={<RequireAuth role="student"><StudentDashboard /></RequireAuth>} />
      <Route path="/mentor" element={<RequireAuth role="mentor"><MentorDashboard /></RequireAuth>} />
      <Route path="/mentor/submissions/:id" element={<RequireAuth role="mentor"><MentorDetail /></RequireAuth>} />
      <Route path="/proof/:id" element={<ProofPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    <SupportWidget />
    </>
  )
}
