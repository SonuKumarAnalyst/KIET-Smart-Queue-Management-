import { Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "react-hot-toast";
import { initSystemThemeSync } from "./lib/theme";

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const About = lazy(() => import("./pages/About"));
const DisplayBoard = lazy(() => import("./pages/DisplayBoard"));
const CampusMapPage = lazy(() => import("./pages/CampusMapPage"));
const VerifySlip = lazy(() => import("./pages/VerifySlip"));
const NotFound = lazy(() => import("./pages/NotFound"));

const StudentDashboard = lazy(() => import("./pages/student/StudentDashboard"));
const StaffDashboard = lazy(() => import("./pages/staff/StaffDashboard"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const Profile = lazy(() => import("./pages/Profile"));

const GuestJoin = lazy(() => import("./pages/guest/GuestJoin"));
const GuestTicket = lazy(() => import("./pages/guest/GuestTicket"));
const GuestEntry = lazy(() => import("./pages/guest/GuestEntry"));

import ErrorBoundary from "./components/ErrorBoundary";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import SmoothScroll from "./components/SmoothScroll";
import Chatbot from "./components/Chatbot";
import FeedbackPrompt from "./components/student/FeedbackPrompt";
import ThemeToggle from "./components/ThemeToggle";
import VideoCallModal from "./components/VideoCallModal";
import { CommandPalette, PageLoader } from "./components/ui";

function Layout({ children }) {
  const location = useLocation();
  const path = location.pathname || "/";

  const isGuestRoute =
    path.startsWith("/guest/join") ||
    path.startsWith("/guest/ticket") ||
    path.startsWith("/guest/entry");

  const isAuthRoute =
    path.startsWith("/login") ||
    path.startsWith("/signup");

  const isDisplayRoute = path.startsWith("/display");

  const isDashboardRoute =
    path.startsWith("/student") ||
    path.startsWith("/staff") ||
    path.startsWith("/admin") ||
    path.startsWith("/profile");

  const hideLayout = isGuestRoute || isAuthRoute || isDashboardRoute || isDisplayRoute;
  const showFooter = path === "/" || path === "/about";

  return (
    <div className="relative min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-200">
      <SmoothScroll />
      {!hideLayout && <Navbar />}
      {(isAuthRoute || isGuestRoute) && (
        <ThemeToggle className="fixed right-4 top-4 z-[60]" />
      )}
      {children}
      <CommandPalette />
      <VideoCallModal />
      {isDashboardRoute && <FeedbackPrompt />}
      {!isAuthRoute && !isGuestRoute && !isDisplayRoute && <Chatbot />}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3800,
          style: {
            background: "var(--glass-bg-strong)",
            color: "var(--text-primary)",
            border: "1px solid var(--glass-border)",
            borderRadius: "14px",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            boxShadow: "var(--shadow-md)",
            fontSize: "0.875rem",
            fontWeight: 500,
          },
          success: {
            iconTheme: { primary: "#059669", secondary: "#FFFFFF" },
          },
          error: {
            iconTheme: { primary: "#DC2626", secondary: "#FFFFFF" },
          },
        }}
      />
      {!hideLayout && showFooter && <Footer />}
    </div>
  );
}

export default function App() {
  useEffect(() => initSystemThemeSync(), []);

  return (
    <MotionConfig reducedMotion="user">
      <Layout>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/display" element={<DisplayBoard />} />
            <Route path="/campus-map" element={<CampusMapPage />} />
            <Route path="/verify" element={<VerifySlip />} />
            <Route path="/verify/:referenceId" element={<VerifySlip />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            {/* Guest QR Routes */}
            <Route path="/guest/join" element={<GuestJoin />} />
            <Route path="/guest/ticket" element={<GuestTicket />} />
            <Route path="/guest/entry/:qrId" element={<GuestEntry />} />
            <Route path="/guest/join/:sessionToken" element={<GuestJoin />} />

            {/* Protected Role Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <ErrorBoundary>
                    <StudentDashboard />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/services"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <ErrorBoundary>
                    <StudentDashboard initialTab="services" />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />

            <Route
              path="/staff"
              element={
                <ProtectedRoute allowedRoles={["staff"]}>
                  <ErrorBoundary>
                    <StaffDashboard />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/qr-scanner"
              element={
                <ProtectedRoute allowedRoles={["staff"]}>
                  <ErrorBoundary>
                    <StaffDashboard initialTab="qr" />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <ErrorBoundary>
                    <AdminDashboard />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={["student", "staff", "admin"]}>
                  <ErrorBoundary>
                    <Profile />
                  </ErrorBoundary>
                </ProtectedRoute>
              }
            />

            {/* 404 Fallback */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Layout>
    </MotionConfig>
  );
}
