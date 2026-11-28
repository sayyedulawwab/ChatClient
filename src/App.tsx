import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import DirectView from './components/Direct/DirectView';
import Home from './components/Home';
import InvitePage from './components/Invite/InvitePage';
import AppShell from './components/Layout/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import RoomView from './components/Rooms/RoomView';
import { AuthProvider } from './contexts/AuthProvider';

const NotFound = () => (
  <main className="auth-page">
    <div className="auth-card center">
      <h1>Page not found</h1>
      <p className="muted">There's nothing at this address.</p>
      <Link to="/" className="button button-primary">
        Go home
      </Link>
    </div>
  </main>
);

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Home />} />
          <Route path="rooms/:roomId" element={<RoomView />} />
          <Route path="dm/:userId" element={<DirectView />} />
          <Route path="invite/:code" element={<InvitePage />} />
        </Route>
        {/* Old routes from the first version of the client. */}
        <Route path="/select-room" element={<Navigate to="/" replace />} />
        <Route path="/chat-room/:roomId" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);

export default App;
