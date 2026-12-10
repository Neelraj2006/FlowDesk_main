import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx'; import Footer from './components/Footer.jsx'; import AIAssistant from './components/AIAssistant.jsx';
import Landing from './pages/Landing.jsx'; import Search from './pages/Search.jsx'; import DoctorProfile from './pages/DoctorProfile.jsx';
import { Login, Register } from './pages/AuthPages.jsx'; import Dashboard from './pages/Dashboard.jsx'; import RegisterClinic from './pages/RegisterClinic.jsx';
import Info from './pages/Info.jsx'; import ClinicDashboard from './pages/ClinicDashboard.jsx'; import AdminDashboard from './pages/AdminDashboard.jsx'; import { useAuth } from './auth.jsx';
const Guard = ({ role, children }) => { const { user, loading } = useAuth(); if (loading) return null; return user?.role === role ? children : <Navigate to="/login" />; };
export default function App() {
  return (<><Navbar /><main className="min-h-[70vh]"><Routes>
    <Route path="/" element={<Landing />} /><Route path="/search" element={<Search />} /><Route path="/doctors/:id" element={<DoctorProfile />} />
    <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} /><Route path="/register-clinic" element={<RegisterClinic />} />
    <Route path="/dashboard" element={<Guard role="patient"><Dashboard /></Guard>} />
    <Route path="/clinic" element={<Guard role="clinic"><ClinicDashboard /></Guard>} />
    <Route path="/admin" element={<Guard role="admin"><AdminDashboard /></Guard>} />
    <Route path="/info/:slug" element={<Info />} /><Route path="*" element={<Navigate to="/" />} />
  </Routes></main><Footer /><AIAssistant /></>);
}
