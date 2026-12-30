const Sprint = React.lazy(() => import('./pages/Sprint'));
import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import ProductBacklog from './pages/ProductBacklog';

import { RetroHub } from './components/RetroHub';
const Retrospective = React.lazy(() => import('./pages/Retrospective'));

function App() {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  });

  return (
    <Router>
      <RetroHub key={user?.id || 'guest'} user={user}>
        <Routes>
          <Route
            path="/retrospectives/:id"
            element={
              user ? (
                <React.Suspense fallback={<p>Loading meeting…</p>}>
                  <Retrospective />
                </React.Suspense>
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/auth"
            element={!user ? <AuthPage setUser={setUser} /> : <Navigate to="/dashboard" />}
          />
          <Route
            path="/dashboard"
            element={user ? <Dashboard user={user} setUser={setUser} /> : <Navigate to="/auth" />}
          />
          <Route
            path="/projects/:projectId/backlog"
            element={user ? <ProductBacklog user={user} /> : <Navigate to="/auth" />}
          />
          <Route
            path="/projects/:projectId/sprint"
            element={
              user ? (
                <React.Suspense fallback={<p>Loading sprint…</p>}>
                  <Sprint user={user} />
                </React.Suspense>
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route path="*" element={<Navigate to="/auth" />} />
        </Routes>
      </RetroHub>
    </Router>
  );
}

export default App;
