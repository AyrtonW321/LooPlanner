import { lazy, Suspense } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import { useLocation } from "react-router-dom"
import ThemeToggle from "./components/ThemeToggle"
import { AppShellSkeleton, CenteredCardSkeleton } from "./components/PageSkeletons"

// Route-level code splitting keeps the initial bundle small; each page loads
// on demand behind the Suspense fallback below.
const HomePage = lazy(() => import("./pages/HomePage"))
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"))
const Login = lazy(() => import("./pages/login/Login"))
const Register = lazy(() => import("./pages/login/Register"))
const ForgotPassword = lazy(() => import("./pages/login/ForgotPassword"))
const Onboarding = lazy(() => import("./pages/login/Onboarding"))
const MainPage = lazy(() => import("./pages/MainPage"))
const Dashboard = lazy(() => import("./pages/Dashboard"))
const ProfilePage = lazy(() => import("./pages/ProfilePage"))
const TimetablePage = lazy(() => import("./pages/TimetablePage"))
const CoursesPage = lazy(() => import("./pages/CoursesPage"))
const CourseInfoPage = lazy(() => import("./pages/CourseInfoPage"))
const AdvisorPage = lazy(() => import("./pages/AdvisorPage"))
const PlannerLayout = lazy(() => import("./pages/planner/PlannerLayout"))
const PlannerTerms = lazy(() => import("./pages/planner/PlannerTerms"))
const MyDegree = lazy(() => import("./pages/planner/MyDegree"))
const CompletedPage = lazy(() => import("./pages/planner/CompletedPage"))
const CoopPage = lazy(() => import("./pages/planner/CoopPage"))

function PageFallback({ isApp }: { isApp: boolean }) {
  return isApp ? <AppShellSkeleton /> : <CenteredCardSkeleton />
}

export default function App() {
  const { pathname } = useLocation()
  const isApp = pathname.startsWith("/app")
  return (
    <>
    {!isApp && <div className="public-theme-toggle"><ThemeToggle /></div>}
    <Suspense fallback={<PageFallback isApp={isApp} />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* First-run profile setup (auth required, no navbar) */}
        <Route path="/onboarding" element={<Onboarding />} />

        {/* Protected app area (NavBar shows here) */}
        <Route path="/app" element={<MainPage />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/:code" element={<CourseInfoPage />} />
          <Route path="advisor" element={<AdvisorPage />} />
          <Route path="planner" element={<PlannerLayout />}>
            <Route index element={<PlannerTerms />} />
            <Route path="degree" element={<MyDegree />} />
            <Route path="completed" element={<CompletedPage />} />
            <Route path="coop" element={<CoopPage />} />
          </Route>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="timetable" element={<TimetablePage />} />
        </Route>

        {/* Unknown routes fall back home. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </>
  )
}
