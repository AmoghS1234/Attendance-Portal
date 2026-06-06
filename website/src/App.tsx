import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Teachers from './pages/Teachers'
import Classes from './pages/Classes'
import Subjects from './pages/Subjects'
import Students from './pages/Students'
import Devices from './pages/Devices'
import RfidTags from './pages/RfidTags'
import Sessions from './pages/Sessions'
import Layout from './components/Layout'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      
      {/* Protected routes wrapped in Layout */}
      <Route path="/dashboard" element={<Layout><Dashboard /></Layout>} />
      <Route path="/teachers" element={<Layout><Teachers /></Layout>} />
      <Route path="/classes" element={<Layout><Classes /></Layout>} />
      <Route path="/subjects" element={<Layout><Subjects /></Layout>} />
      <Route path="/students" element={<Layout><Students /></Layout>} />
      <Route path="/devices" element={<Layout><Devices /></Layout>} />
      <Route path="/rfid" element={<Layout><RfidTags /></Layout>} />
      <Route path="/sessions" element={<Layout><Sessions /></Layout>} />
    </Routes>
  )
}

export default App
