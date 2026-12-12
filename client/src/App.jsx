import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router-dom';
import { Navbar, Footer } from './components/Shared.jsx';
import Home from './pages/Home.jsx';
import Inventory from './pages/Inventory.jsx';
import Account from './pages/Account.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { SavedProvider } from './context/SavedContext.jsx';
import Saved from './pages/Saved.jsx';

const Showroom = lazy(() => import('./pages/Showroom.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const CarEditor = lazy(() => import('./pages/CarEditor.jsx'));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <SavedProvider>
      <ScrollTop />
      <Navbar />
      <main>
        <Suspense fallback={<div className="center-msg page-pad"><div className="spinner" /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/car/:id" element={<Showroom />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/login" element={<Account mode="login" />} />
            <Route path="/register" element={<Account mode="register" />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/cars/:id" element={<CarEditor />} />
            <Route
              path="*"
              element={
                <div className="container page-pad center-msg">
                  <h2>Page not found</h2>
                  <Link className="btn btn-primary" to="/">Go home</Link>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      </SavedProvider>
    </AuthProvider>
  );
}
