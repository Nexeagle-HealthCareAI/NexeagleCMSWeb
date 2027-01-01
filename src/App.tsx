import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore';
import Layout from './components/Layout';
import Dashboard from './features/dashboard/pages/Dashboard';
import TodayPage from './features/today/TodayPage';
import LeadsPage from './features/leads/LeadsPage';
import LeadPage from './features/leads/LeadPage';
import { ApprovalsPage, PlansPage, InsightsPage, SymptomRouterPage, FreeTierPage } from './features/shell/MenuPages';
import Login from './features/login/pages/Login';
import ChangePassword from './features/login/pages/ChangePassword';
import HospitalDetails from './features/dashboard/pages/HospitalDetails';
import OnboardedHospitals from './features/dashboard/pages/OnboardedHospitals';
import RadCentersPage from './features/radCenters/pages/RadCentersPage';
import RadCentreDetails from './features/radCenters/pages/RadCentreDetails';
import DoctorsPage from './features/doctors/pages/DoctorsPage';
import UnclaimedListPage from './features/unclaimed/UnclaimedListPage';
import GoogleDoctorsPage from './features/website/GoogleDoctorsPage';
import DoctorRecordsPage from './features/website/DoctorRecordsPage';
import UnclaimedDoctorPage from './features/unclaimed/UnclaimedDoctorPage';
import DoctorDekhoTodayPage from './features/unclaimed/TodayPage';
import AddDoctorPage from './features/unclaimed/AddDoctorPage';
import DoctorDekhoOverviewPage from './features/unclaimed/OverviewPage';
import RequestsPage from './features/unclaimed/RequestsPage';
import HelpCallsPage from './features/unclaimed/HelpCallsPage';
import FollowUpsPage from './features/unclaimed/FollowUpsPage';
import ClaimsPage from './features/unclaimed/ClaimsPage';
import MyProfile from './features/profile/pages/MyProfile';
import ConnectClaudePage from './features/connect/ConnectClaudePage';
import LiveSupport from './features/support/pages/LiveSupport';
import PlanCalculatorPage from './features/subscriptions/PlanCalculatorPage';
import DataMigrationPage from './features/dataMigration/pages/DataMigrationPage';
import NewMigrationWizard from './features/dataMigration/pages/NewMigrationWizard';
import PartnerDashboard from './features/partners/pages/PartnerDashboard';
import UsersAccess from './features/admin/pages/UsersAccess';
import MarketingPage from './features/marketing/pages/MarketingPage';
import VitaAgentsPage from './features/vitaAgents/pages/VitaAgentsPage';
import { VitaLayout, VitaOverviewPage, VitaRunsPage, VitaCasesPage, VitaCoveragePage, VitaSchedulesPage, VitaLearningPage, VitaSettingsPage, VitaKnownFindingsPage, VitaAgentKitPage, VitaAgentTryPage, VitaAiAgentsPage } from './features/vitaAgents';
import HealthWikiPage from './features/healthWiki/pages/HealthWikiPage';
import ArticleEditorPage from './features/healthWiki/pages/ArticleEditorPage';
import ContributorsPage from './features/healthWiki/pages/ContributorsPage';
import TopicRequestsPage from './features/healthWiki/pages/TopicRequestsPage';
import ReaderCommentsPage from './features/healthWiki/pages/ReaderCommentsPage';
import HindiVersionPage from './features/healthWiki/pages/HindiVersionPage';
import TopicRequestDetailPage from './features/healthWiki/pages/TopicRequestDetailPage';
import { canUseHealthWiki } from './features/healthWiki/access';
import WorkBoardPage from './features/work/pages/WorkBoardPage';
import WhatsAppPage from './features/whatsapp/WhatsAppPage';
import { canViewWhatsApp } from './features/whatsapp/access';
import SocialPage from './features/social/SocialPage';
import { canViewSocial } from './features/social/access';
import GooglePage from './features/google/GooglePage';
import { canViewGoogle } from './features/google/access';
import KeywordsPage from './features/keywords/KeywordsPage';
import { canViewKeywords } from './features/keywords/access';
import WebsitePage from './features/website/WebsitePage';
import { canViewWebsite } from './features/website/access';
import ProfilesPage from './features/profiles/ProfilesPage';
import { canViewProfiles } from './features/profiles/access';
import StudioPage from './features/studio/StudioPage';
import ContentPlannerPage from './features/contentPlanner/ContentPlannerPage';
import DrivePage from './features/drive/DrivePage';
import VideosPage from './features/videos/VideosPage';
import { canViewStudio } from './features/studio/access';
import MarketingHome from './features/marketingHub/MarketingHome';
import { canOpenMarketing } from './features/marketingHub/access';
import { canViewWork } from './features/work/access';
import RequirePermission from './components/RequirePermission';
import BotHealthPage from './features/botObservability/pages/BotHealthPage';
import { BOT_HEALTH_VIEW } from './features/botObservability/access';
import EmergencyPage from './features/emergency/EmergencyPage';
import NoAccess from './components/NoAccess';
import ErrorBoundary from './components/ErrorBoundary';
import InactivityTracker from './components/InactivityTracker';
// Loaded last on purpose: brings the older pages' own styles onto the shared look.
import './styles/harmony.css';

// Auth gate: requires login, and forces a password change when flagged.
const ProtectedRoute = ({ children, allowWhilePasswordChange = false }: { children: React.ReactElement; allowWhilePasswordChange?: boolean }) => {
  const { isAuthenticated, isLoading, mustChangePassword } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Loading...
      </div>
    );
  }

  // Remember where they were going (a shared link to a work item, say) to go there after signing in.
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (mustChangePassword && !allowWhilePasswordChange) return <Navigate to="/change-password" replace />;
  return children;
};

// The Daily Work Board is gated by `work.view` (or the local mock flag, VITE_WORK_MOCK).
const RequireWork = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewWork(permissions) ? children : <Navigate to="/no-access" replace />;
};

// WhatsApp is gated by `whatsapp.view` (or the local mock flag, VITE_WA_MOCK).
const RequireWhatsApp = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewWhatsApp(permissions) ? children : <Navigate to="/no-access" replace />;
};

// Social (Facebook Page + Instagram) is gated by `social.view` (or the local mock flag, VITE_SOCIAL_MOCK).
const RequireSocial = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewSocial(permissions) ? children : <Navigate to="/no-access" replace />;
};

// Google (Analytics, Ads, lead forms) is gated by `google.view` (or the local mock flag, VITE_GOOGLE_MOCK).
const RequireGoogle = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewGoogle(permissions) ? children : <Navigate to="/no-access" replace />;
};

// Keywords (search phrases, topics, content plan) is gated by `keywords.view` (or the local mock flag, VITE_KEYWORDS_MOCK).
const RequireKeywords = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewKeywords(permissions) ? children : <Navigate to="/no-access" replace />;
};

// Manage Website (places, page text, coverage) is gated by `website.view` (or VITE_WEBSITE_MOCK); the Marketing home by any Marketing section.
const RequireWebsite = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewWebsite(permissions) ? children : <Navigate to="/no-access" replace />;
};
const RequireProfiles = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewProfiles(permissions) ? children : <Navigate to="/no-access" replace />;
};
const RequireStudio = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canViewStudio(permissions) ? children : <Navigate to="/no-access" replace />;
};
const RequireMarketing = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((st) => st.permissions) || [];
  return canOpenMarketing(permissions) ? children : <Navigate to="/no-access" replace />;
};

// Health Wiki is gated by `health-wiki.manage` (or the local mock flag while the backend is not wired).
const RequireHealthWiki = ({ children }: { children: React.ReactElement }) => {
  const permissions = useAuthStore((s) => s.permissions);
  return canUseHealthWiki(permissions) ? children : <Navigate to="/no-access" replace />;
};

function App() {
  const { isAuthenticated, token, silentRefresh } = useAuthStore();
  const [booting, setBooting] = React.useState(true);

  React.useEffect(() => {
    // The access token IS persisted (useAuthStore's zustand `persist` includes it in
    // partialize, rehydrated from localStorage before this effect runs), so this branch
    // is a defensive fallback for the rarer case where isAuthenticated rehydrated but
    // token didn't (partial localStorage failure/tampering) rather than the normal-reload
    // path. Try a silent refresh using the HttpOnly refresh cookie before rendering any
    // protected routes in that case.
    if (isAuthenticated && !token) {
      silentRefresh().finally(() => setBooting(false));
    } else {
      setBooting(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (booting) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Loading...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <InactivityTracker />
      <ErrorBoundary>
        <Routes>
          <Route path="/partner-dashboard/:token" element={<PartnerDashboard />} />
          <Route path="/login" element={<Login />} />
          {/* Claude sends a team member here to connect it to their Daily Work Board (OAuth sign-in). */}
          <Route path="/connect/claude" element={<ProtectedRoute><ConnectClaudePage /></ProtectedRoute>} />
          <Route path="/change-password" element={
            <ProtectedRoute allowWhilePasswordChange>
              <ChangePassword />
            </ProtectedRoute>
          } />


          {/* Protected app shell */}
          <Route path="/" element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            {/* Today shows each section only to people allowed to open its page. */}
            <Route index element={<TodayPage />} />
            <Route path="growth" element={<RequirePermission perm="dashboard.view"><Dashboard /></RequirePermission>} />
            <Route path="onboarded-hospitals" element={<RequirePermission perm="onboarded-hospitals.view"><OnboardedHospitals /></RequirePermission>} />
            <Route path="rad-centers" element={<RequirePermission perm="dashboard.view"><RadCentersPage /></RequirePermission>} />
            <Route path="rad-centers/:id" element={<RequirePermission perm="dashboard.view"><RadCentreDetails /></RequirePermission>} />
            <Route path="doctors" element={<DoctorsPage />} />
            {/* Unclaimed doctors on Doctor Dekho: listed by the team, appointment by request. */}
            <Route path="doctors/unclaimed" element={<RequirePermission perm="unclaimed.view"><UnclaimedListPage /></RequirePermission>} />
            <Route path="doctors/unclaimed/new" element={<RequirePermission perm="unclaimed.edit"><UnclaimedDoctorPage /></RequirePermission>} />
            <Route path="doctors/unclaimed/quick-add" element={<Navigate to="/doctors/add" replace />} />
            <Route path="doctors/unclaimed/import" element={<Navigate to="/doctors/add" replace />} />
            <Route path="doctor-dekho" element={<RequirePermission perm="unclaimed.view"><DoctorDekhoOverviewPage /></RequirePermission>} />
            <Route path="doctors/today" element={<RequirePermission perm="unclaimed.view"><DoctorDekhoTodayPage /></RequirePermission>} />
            {/* Add a doctor opens as a pop-up over the Doctors list; closing it goes back to the list. */}
            <Route path="doctors/add" element={<RequirePermission perm="unclaimed.edit"><><UnclaimedListPage /><AddDoctorPage /></></RequirePermission>} />
            <Route path="doctors/unclaimed/:id" element={<RequirePermission perm="unclaimed.view"><UnclaimedDoctorPage /></RequirePermission>} />
            <Route path="doctors/google" element={<RequirePermission perm="website.view"><GoogleDoctorsPage /></RequirePermission>} />
            <Route path="doctors/records" element={<RequirePermission perm="website.view"><DoctorRecordsPage /></RequirePermission>} />
            <Route path="doctors/requests" element={<RequirePermission perm="unclaimed.view"><RequestsPage /></RequirePermission>} />
            <Route path="doctors/help-calls" element={<RequirePermission perm="unclaimed.view"><HelpCallsPage /></RequirePermission>} />
            <Route path="doctors/follow-ups" element={<RequirePermission perm="unclaimed.view"><FollowUpsPage /></RequirePermission>} />
            <Route path="doctors/claims" element={<RequirePermission perm="unclaimed.view"><ClaimsPage /></RequirePermission>} />
            {/* Partners, Leads & CRM and Referral codes were taken out of the CMS (November 2026).
                Old links and bookmarks land on Today instead of an empty page.
                /social is now the Facebook and Instagram section (below). */}
            <Route path="partners" element={<Navigate to="/" replace />} />
            <Route path="leads" element={<Navigate to="/" replace />} />
            <Route path="referral-codes" element={<Navigate to="/" replace />} />
            <Route path="data-migration" element={<RequirePermission perm="data-migration.manage"><DataMigrationPage /></RequirePermission>} />
            <Route path="data-migration/new" element={<RequirePermission perm="data-migration.manage"><NewMigrationWizard /></RequirePermission>} />
            <Route path="data-migration/:id" element={<RequirePermission perm="data-migration.manage"><NewMigrationWizard /></RequirePermission>} />
            <Route path="hospital/:id" element={<RequirePermission perm="hospital-details.view"><HospitalDetails /></RequirePermission>} />
            {/* Money: Manage Subscription's four tabs are now three pages (1HMS and 1Rad approvals share one). */}
            <Route path="approvals" element={<RequirePermission perm="subscriptions.view"><ApprovalsPage /></RequirePermission>} />
            <Route path="plans" element={<RequirePermission perm="subscriptions.view"><PlansPage /></RequirePermission>} />
            <Route path="plan-calculator" element={<RequirePermission perm="subscriptions.manage"><PlanCalculatorPage /></RequirePermission>} />
            <Route path="subscriptions" element={<Navigate to="/approvals" replace />} />
            <Route path="manage-plans" element={<Navigate to="/plans" replace />} />
            {/* Pages that used to be tabs inside Doctor Dekho and Onboarded Hospitals. */}
            <Route path="insights" element={<InsightsPage />} />
            <Route path="symptom-router" element={<SymptomRouterPage />} />
            <Route path="bot-health" element={<RequirePermission perm={BOT_HEALTH_VIEW}><BotHealthPage /></RequirePermission>} />
            <Route path="free-tier" element={<RequirePermission perm="onboarded-hospitals.view"><FreeTierPage /></RequirePermission>} />
            <Route path="emergency" element={<RequirePermission perm="emergency.manage"><EmergencyPage /></RequirePermission>} />
            <Route path="work" element={<RequireWork><WorkBoardPage /></RequireWork>} />
            <Route path="whatsapp" element={<RequireWhatsApp><WhatsAppPage /></RequireWhatsApp>} />
            <Route path="whatsapp/:tab" element={<RequireWhatsApp><WhatsAppPage /></RequireWhatsApp>} />
            <Route path="social" element={<RequireSocial><SocialPage /></RequireSocial>} />
            <Route path="social/:tab" element={<RequireSocial><SocialPage /></RequireSocial>} />
            <Route path="social/:tab/:id" element={<RequireSocial><SocialPage /></RequireSocial>} />
            <Route path="google" element={<RequireGoogle><GooglePage /></RequireGoogle>} />
            <Route path="google/:tab" element={<RequireGoogle><GooglePage /></RequireGoogle>} />
            <Route path="keywords" element={<RequireKeywords><KeywordsPage /></RequireKeywords>} />
            <Route path="keywords/:tab" element={<RequireKeywords><KeywordsPage /></RequireKeywords>} />
            <Route path="health-wiki" element={<RequireHealthWiki><HealthWikiPage /></RequireHealthWiki>} />
            <Route path="health-wiki/contributors" element={<RequireHealthWiki><ContributorsPage /></RequireHealthWiki>} />
            <Route path="health-wiki/comments" element={<RequireHealthWiki><ReaderCommentsPage /></RequireHealthWiki>} />
            <Route path="health-wiki/topics" element={<RequireHealthWiki><TopicRequestsPage /></RequireHealthWiki>} />
            <Route path="health-wiki/topics/:id" element={<RequireHealthWiki><TopicRequestDetailPage /></RequireHealthWiki>} />
            <Route path="health-wiki/new" element={<RequireHealthWiki><ArticleEditorPage key="new" /></RequireHealthWiki>} />
            <Route path="health-wiki/:slug" element={<RequireHealthWiki><ArticleEditorPage key="edit" /></RequireHealthWiki>} />
            <Route path="health-wiki/:slug/hindi" element={<RequireHealthWiki><HindiVersionPage /></RequireHealthWiki>} />
            {/* What is left of Marketing: the demo logins log. */}
            <Route path="demo-logins" element={<RequirePermission perm="marketing.view"><MarketingPage key="demo" section="demo" /></RequirePermission>} />
            <Route path="marketing" element={<RequireMarketing><MarketingHome /></RequireMarketing>} />
            <Route path="marketing/profile" element={<RequireProfiles><ProfilesPage /></RequireProfiles>} />
            <Route path="marketing/studio" element={<RequireStudio><StudioPage /></RequireStudio>} />
            <Route path="marketing/content" element={<RequireKeywords><ContentPlannerPage /></RequireKeywords>} />
            <Route path="marketing/drive" element={<RequireKeywords><DrivePage /></RequireKeywords>} />
            <Route path="marketing/leads" element={<RequirePermission perm="marketing.view"><LeadsPage /></RequirePermission>} />
            <Route path="marketing/leads/lead/:id" element={<RequirePermission perm="marketing.view"><LeadPage /></RequirePermission>} />
            <Route path="marketing/leads/:tab" element={<RequirePermission perm="marketing.view"><LeadsPage /></RequirePermission>} />
            <Route path="marketing/videos" element={<RequireKeywords><VideosPage /></RequireKeywords>} />
            <Route path="website" element={<RequireWebsite><WebsitePage /></RequireWebsite>} />
            <Route path="website/:tab" element={<RequireWebsite><WebsitePage /></RequireWebsite>} />
            <Route path="vita-agents" element={<RequirePermission perm="dashboard.view"><VitaAgentsPage /></RequirePermission>} />
            <Route path="vita" element={<RequirePermission perm="vita.view"><VitaLayout /></RequirePermission>}>
              <Route index element={<VitaOverviewPage />} />
              <Route path="runs" element={<VitaRunsPage />} />
              <Route path="cases" element={<VitaCasesPage />} />
              <Route path="coverage" element={<VitaCoveragePage />} />
              <Route path="known" element={<VitaKnownFindingsPage />} />
              <Route path="agents" element={<VitaAgentKitPage />} />
              <Route path="agents/:name" element={<VitaAgentTryPage />} />
              <Route path="ai" element={<VitaAiAgentsPage />} />
              <Route path="schedules" element={<VitaSchedulesPage />} />
              <Route path="learning" element={<VitaLearningPage />} />
              <Route path="settings" element={<VitaSettingsPage />} />
            </Route>
            {/* Everyone's own profile (the old Settings page needed settings.view). */}
            <Route path="profile" element={<MyProfile />} />
            <Route path="settings" element={<Navigate to="/profile" replace />} />
            <Route path="support" element={<RequirePermission perm="live-support.view"><LiveSupport key="live" view="live" /></RequirePermission>} />
            <Route path="support/history" element={<RequirePermission perm="live-support.view"><LiveSupport key="history" view="history" /></RequirePermission>} />
            <Route path="users" element={<RequirePermission perm="user-management.view"><UsersAccess /></RequirePermission>} />
            <Route path="no-access" element={<NoAccess />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
