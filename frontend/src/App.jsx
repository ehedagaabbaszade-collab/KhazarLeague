import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { AdminResourcePage, StandingsPage } from './pages/admin/AdminResourcePage';
import { MediaStudioPage } from './pages/admin/MediaStudioPage';
import { KnockoutPage } from './pages/admin/KnockoutPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { LineupBuilderPage, MatchProfilePage, NewsArticlePage, PlayerProfilePage, TeamProfilePage } from './pages/PublicProfiles';
import { StatisticsPage } from './pages/StatisticsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { PlayerPositionImportPage } from './pages/admin/PlayerPositionImportPage';
import { TeamLineupAdminPage } from './pages/admin/TeamLineupAdminPage';
import { MatchVsAdminPage } from './pages/admin/MatchVsAdminPage';
import { AdminLayout } from './components/layout/AdminLayout';
import { PublicHome, TeamsDirectory, PlayersDirectory, MatchCenter, PublicStandingsPage, MatchVsPage } from './pages/PublicPages';
import './styles/v2.css';
import './styles/admin-extra.css';
import './styles/vs.css';
import PwaControls from './components/PwaControls';

function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <div className="loading-panel">Yüklənir...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && user && !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  return <Routes>
    <Route path="/" element={<PublicHome />} />
    <Route path="/teams" element={<TeamsDirectory />} />
    <Route path="/players" element={<PlayersDirectory />} />
    <Route path="/matches" element={<MatchCenter />} />
    <Route path="/matches/:matchId/vs" element={<MatchVsPage />} />
    <Route path="/standings" element={<PublicStandingsPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/teams/:teamId" element={<TeamProfilePage />} />
    <Route path="/players/:playerId" element={<PlayerProfilePage />} />
    <Route path="/matches/:matchId" element={<MatchProfilePage />} />
    <Route path="/statistics" element={<StatisticsPage />} />
    <Route path="/news/:newsId" element={<NewsArticlePage />} />
    <Route element={<ProtectedRoute allowedRoles={['super_admin']}><AdminLayout /></ProtectedRoute>}>
      <Route path="/admin/dashboard" element={<DashboardPage />} />
      <Route path="/admin/tournaments" element={<AdminResourcePage type="tournaments" />} />
      <Route path="/admin/seasons" element={<AdminResourcePage type="seasons" />} />
      <Route path="/admin/sponsors" element={<AdminResourcePage type="sponsors" />} />
      <Route path="/admin/teams" element={<AdminResourcePage type="teams" />} />
      <Route path="/admin/players" element={<AdminResourcePage type="players" />} />
      <Route path="/admin/player-positions" element={<PlayerPositionImportPage />} />
      <Route path="/admin/matches" element={<AdminResourcePage type="matches" />} />
      <Route path="/admin/lineups" element={<LineupBuilderPage />} />
      <Route path="/admin/team-lineups" element={<TeamLineupAdminPage />} />
      <Route path="/admin/match-vs" element={<MatchVsAdminPage />} />
      <Route path="/admin/standings" element={<StandingsPage />} />
      <Route path="/admin/knockout" element={<KnockoutPage />} />
      <Route path="/admin/awards" element={<AdminResourcePage type="awards" />} />
      <Route path="/admin/announcements" element={<AdminResourcePage type="announcements" />} />
      <Route path="/admin/documents" element={<AdminResourcePage type="documents" />} />
      <Route path="/admin/media" element={<MediaStudioPage />} />
      <Route path="/admin/media-templates" element={<AdminResourcePage type="media" />} />
      <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
      <Route path="/admin/settings" element={<SettingsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function PwaGate() { const { pathname } = useLocation(); return /^\/(admin|login)/.test(pathname) ? null : <PwaControls />; }

export default function App() {
  return <AuthProvider><BrowserRouter><AppRoutes /><PwaGate /></BrowserRouter></AuthProvider>;
}
