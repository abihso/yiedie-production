import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// Fix: Import from "react-router-dom" instead of "react-router"
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./modules/Auth/index.tsx";
import Register from "./modules/Auth/register.tsx";
import ForgotPassword from "./modules/Auth/forget-password.tsx";
import Dashboard from "./modules/dashboard/index.tsx";
import Discover from "./modules/dashboard/tabs/discover.tsx";
import Feeds from "./modules/dashboard/tabs/feeds.tsx";
import MessagesRoute from "./modules/dashboard/messages-route.tsx";
import CallRoom from "./modules/dashboard/call-room/index.tsx";
import TwoPeopleCall from "./modules/dashboard/call-room/two-people-call.tsx";
import GroupsCalls from "./modules/dashboard/call-room/groups-call.tsx";
import Profile from "./modules/Auth/profile.tsx"; 
import AdminDashboard from "./modules/admin/index.tsx";
import Saveds from "./modules/admin/saveds.tsx";
import AdminReports from "./modules/admin/reports.tsx";
import { CallProvider } from "./features/calls/call-provider.tsx";
import LoginMobile from "./modules/Auth/mobile/index.tsx";
import RegisterMobile from "./modules/Auth/mobile/register.tsx";

const ResponsiveLogin = () => (
  <>
    <div className="md:hidden">
      <LoginMobile />
    </div>
    <div className="hidden md:block">
      <Login />
    </div>
  </>
);

const ResponsiveRegister = () => (
  <>
    <div className="md:hidden">
      <RegisterMobile />
    </div>
    <div className="hidden md:block">
      <Register />
    </div>
  </>
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <CallProvider>
        <Routes>
          <Route path="/" element={<ResponsiveLogin />} />
          <Route path="/register" element={<ResponsiveRegister />} />
          <Route path="/home" element={<Dashboard />} />
          <Route path="/forget-password" element={<ForgotPassword />} />
          <Route path="/dashboard/discovery" element={<Discover />} />
          <Route path="/dashboard/feeds" element={<Feeds />} />
          <Route path="/dashboard/messages" element={<MessagesRoute />} />
          <Route path="/dashboard/saveds" element={<Saveds />} />
          <Route path="/dashboard/admin" element={<AdminDashboard />} />
          <Route path="/dashboard/admin/reports" element={<AdminReports />} />
          <Route path="/dashboard/counsellor" element={<AdminDashboard />} />
          <Route path="/callroom/session" element={<CallRoom />} />
          <Route path="/callroom/two-people-call" element={<TwoPeopleCall />} />
          <Route path="/callroom/groups-call" element={<GroupsCalls />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/feeds-mobile" element={<Feeds />} />
          <Route path="/register-mobile" element={<RegisterMobile />} />
        </Routes>
      </CallProvider>
    </BrowserRouter>
  </StrictMode>,
);
