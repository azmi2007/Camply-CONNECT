import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './features/permissions/ProtectedRoute';

import { HomePage } from './pages/Home/HomePage';
import { CommunityPage } from './pages/Community/CommunityPage';
import { EventsPage } from './pages/Events/EventsPage';
import { EventDetailPage } from './pages/Events/EventDetailPage';
import { CalendarPage } from './pages/Calendar/CalendarPage';
import { CareersPage } from './pages/Careers/CareersPage';
import { AlumniPage } from './pages/Alumni/AlumniPage';
import { AlumniProfilePage } from './pages/Alumni/AlumniProfilePage';
import { FacultiesPage } from './pages/Faculties/FacultiesPage';
import { MentorshipPage } from './pages/Mentorship/MentorshipPage';

import { LoginPage } from './pages/Auth/LoginPage';
import { RegisterPage } from './pages/Auth/RegisterPage';
import { ForgotPasswordPage } from './pages/Auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/Auth/ResetPasswordPage';
import { AccountStatusPage, RoleSelectionPage, VerificationStatusPage } from './pages/Auth/AccountAccessPages';
import { UnauthorizedPage } from './pages/Auth/UnauthorizedPage';

import { StudentDashboard } from './pages/Dashboard/StudentDashboard';
import { AlumniDashboard } from './pages/Dashboard/AlumniDashboard';
import { LecturerDashboard } from './pages/Dashboard/LecturerDashboard';
import { AdminDashboard } from './pages/Dashboard/AdminDashboard';
import { DashboardRedirect } from './pages/Dashboard/DashboardRedirect';

import { SettingsPage } from './pages/Settings/SettingsPage';
import { AnnouncementsPage } from './pages/Announcements/AnnouncementsPage';
import { AdminPlaceholder } from './pages/Admin/AdminPlaceholder';
import { VerificationDashboard } from './pages/Admin/VerificationDashboard';
import { LecturerInvitationsPage } from './pages/Admin/LecturerInvitationsPage';
import { AdminUsersPage } from './pages/Admin/AdminUsersPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/faculties" element={<FacultiesPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/careers" element={<CareersPage />} />
          <Route path="/alumni" element={<AlumniPage />} />
          <Route path="/alumni/:id" element={<AlumniProfilePage />} />
          <Route path="/profile/:id" element={<AlumniProfilePage />} />
          <Route path="/mentorship" element={<MentorshipPage />} />

          {/* Auth routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* Kept as a compatibility URL; all roles use the same sign-in form. */}
          <Route path="/admin-login" element={<Navigate to="/login" replace />} />
          <Route path="/select-role" element={<ProtectedRoute><RoleSelectionPage /></ProtectedRoute>} />
          <Route path="/verification-status" element={<ProtectedRoute><VerificationStatusPage /></ProtectedRoute>} />
          <Route path="/account-status" element={<AccountStatusPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Dashboard redirect — sends authenticated users to their role dashboard */}
          <Route path="/dashboard" element={<DashboardRedirect />} />

          {/* Role-specific dashboards */}
          <Route
            path="/dashboard/student"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/alumni"
            element={
              <ProtectedRoute allowedRoles={['ALUMNI']}>
                <AlumniDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/lecturer"
            element={
              <ProtectedRoute allowedRoles={['LECTURER']}>
                <LecturerDashboard />
              </ProtectedRoute>
            }
          />

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="admin.dashboard">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="users.read">
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="content.moderate">
                <AdminPlaceholder section="Event Management" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/careers"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="content.moderate">
                <AdminPlaceholder section="Career Management" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/verification"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="verification.review">
                <VerificationDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="analytics.read">
                <AdminPlaceholder section="Platform Analytics" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="settings.manage">
                <AdminPlaceholder section="Admin Settings" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invitations"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="admin.manage">
                <LecturerInvitationsPage />
              </ProtectedRoute>
            }
          />

          {/* Shared authenticated routes */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/announcements"
            element={
              <ProtectedRoute>
                <AnnouncementsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
