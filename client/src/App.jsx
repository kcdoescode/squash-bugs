import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Welcome from './pages/Welcome';

const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

const RouteFallback = () => (
  <div className="min-h-screen bg-[#F4F1EA] flex items-center justify-center p-4">
    <div className="flex items-center gap-2.5 text-sm font-medium text-[#78756E]">
      <span className="w-4 h-4 rounded-full border-2 border-[#DFA142] border-t-[#1A1918] animate-spin" />
      <span>Loading workspace...</span>
    </div>
  </div>
);

function App() {
  return (
    <Router>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;