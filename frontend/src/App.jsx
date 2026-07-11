import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import UserProfilePage from './pages/UserProfilePage';
import ChatsPage from './pages/ChatsPage';
import ImportPage from './pages/ImportPage';
import VaultPage from './pages/VaultPage';
import KeysPage from './pages/KeysPage';
import ShareLinksPage from './pages/ShareLinksPage';
import AuditPage from './pages/AuditPage';
import SettingsPage from './pages/SettingsPage';
import ShareViewPage from './pages/ShareViewPage';
import NotFoundPage from './pages/NotFoundPage';
import Layout from './components/layout/Layout';

function ProtectedRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"/>
    </div>
  );
  return admin ? children : <Navigate to="/login" replace />;
}

function PublicRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return null;
  return !admin ? children : <Navigate to="/dashboard" replace />;
}

function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Toaster position="top-right" toastOptions={{
      duration: 4000,
      style: theme === 'dark' ? { background: '#1f2937', color: '#f3f4f6', border: '1px solid #374151' } : {},
    }} />
  );
}

export default function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
      <BrowserRouter>
        <ThemedToaster />
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
          <Route path="/share/:token" element={<ShareViewPage />} />
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:id" element={<UserProfilePage />} />
            <Route path="/chats" element={<ChatsPage />} />
            <Route path="/chats/import" element={<ImportPage />} />
            <Route path="/vault" element={<VaultPage />} />
            <Route path="/keys" element={<KeysPage />} />
            <Route path="/share" element={<ShareLinksPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}
