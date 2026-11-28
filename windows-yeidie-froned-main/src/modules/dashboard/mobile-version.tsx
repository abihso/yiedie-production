import { Icon } from "@iconify/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Images } from "../../assets/images";
import {
  normalizeMediaUrl,
  type Booking,
  type Conversation,
  type User,
} from "../../lib/api";
import Calendar from "../../components/calendar";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { LiveBadge } from "../../components/live-badge";
import { useLiveActivity } from "../../components/use-live-activity";

type MobileVersionProps = {
  isLoading?: boolean;
  conversations?: Conversation[];
  appointments?: Booking[];
  pendingAppointments?: Booking[];
  user?: User | null;
  busyBookingIds?: string[];
  isLoggingOut?: boolean;
  logoutError?: string;
  onOpenMessage?: (conversationId: string) => void;
  onViewMessages?: () => void;
  onOpenAppointment?: (booking: Booking) => void;
  onUpdateAppointment?: (
    booking: Booking,
    status: Booking["status"],
  ) => void;
  onBookAppointment?: () => void;
  onManageAvailability?: () => void;
  onViewAppointments?: () => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
};

const mobileDashboardTabs = [
  { to: "/home", label: "Home", icon: "solar:home-2-bold" },
  // {
  //   to: "/dashboard/discovery",
  //   label: "Organization",
  //   icon: "vadivam:network",
  // },
  { to: "/dashboard/feeds", label: "Feeds", icon: "solar:feed-linear" },
  { to: "/dashboard/messages", label: "Messages", icon: "mage:message-round" },
  // { to: "/dashboard/saveds", label: "Saved", icon: "reicon:save" },
];

const MobileVersion = ({
  isLoading = false,
  conversations = [],
  appointments = [],
  pendingAppointments = [],
  user,
  busyBookingIds = [],
  isLoggingOut = false,
  logoutError = "",
  onOpenMessage,
  onViewMessages,
  onOpenAppointment,
  onUpdateAppointment,
  onBookAppointment,
  onManageAvailability,
  onViewAppointments,
  onOpenProfile,
  onLogout,
}: MobileVersionProps) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const activity = useLiveActivity();
  const recentConversations = conversations
    .filter((conversation) => conversation.latestMessage)
    .slice(0, 3);
  const isProfessional =
    user?.role === "counsellor" || user?.role === "admin";
  const upcomingAppointments = appointments
    .filter(
      (booking) =>
        booking.status === "confirmed" || booking.status === "pending",
    )
    .sort(
      (first, second) =>
        Date.parse(first.startsAt) - Date.parse(second.startsAt),
    );

  useEffect(() => {
    if (!isProfileOpen) return;

    function closeProfileMenu(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !profileMenuRef.current?.contains(event.target)
      ) {
        setIsProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeProfileMenu);
    return () => document.removeEventListener("pointerdown", closeProfileMenu);
  }, [isProfileOpen]);

  function conversationName(conversation: Conversation) {
    if (conversation.kind === "group") {
      return conversation.title || "Group conversation";
    }
    return (
      conversation.members.find((member) => member.id !== user?.id)?.fullName ??
      "Conversation"
    );
  }

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading dashboard"
        className="mobile-version-page min-h-screen space-y-4 bg-[#f0f0f0] px-2 pt-2"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-7 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-10 w-10 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-8 w-20 rounded-2xl" />
          <Skeleton className="h-8 w-20 rounded-2xl" />
        </div>
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="space-y-3 rounded-2xl border border-[#ACA9FF] bg-white p-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
        <div className="space-y-3 rounded-2xl border border-[#ACA9FF] bg-white p-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
        <div className="fixed bottom-4 left-3 right-3 flex justify-around rounded-2xl border border-[#e1e3ef] bg-white/95 p-3 shadow-lg">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-10 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-version-page min-h-screen bg-[#f0f0f0] px-2">
      <div className="h-10 flex pt-2 justify-between ">
        <div className="w-1/2 * flex items-center gap-2 group cursor-pointer">
          <Icon
            icon="iconamoon:menu-kebab-vertical-bold"
            className="text-2xl font-extrabold group-hover:text-[#1900FF] shrink-0 transition-all duration-200 group-hover:scale-110"
          />
          <p className="font-extrabold">
            {isProfessional ? "Dashboard" : "Explore"}
          </p>
        </div>
        <div className="w-1/2 flex items-center justify-end gap-1 pr-2">
          <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center">
            <Icon
              icon="mdi:advertisements-off"
              className="text-xl w-[75%] h-[75%] text-white"
            />
          </div>
          <div className="w-10 h-10 rounded-full bg-[#010158] flex items-center justify-center">
            <Icon
              icon="griddy-icons:notification-new"
              className="text-xl w-[75%] h-[75%] text-white"
            />
          </div>
          <div
            ref={profileMenuRef}
            className="relative z-50 flex h-10 w-10 items-center justify-center rounded-full bg-[#010158]"
          >
            <button
              type="button"
              aria-label="Open profile menu"
              aria-expanded={isProfileOpen}
              onClick={() => setIsProfileOpen((open) => !open)}
              className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1900FF]"
            >
              <Avatar className="h-9 w-9">
                <AvatarImage src={normalizeMediaUrl(user?.avatarUrl)} />
                <AvatarFallback>
                  {user?.fullName?.slice(0, 2).toUpperCase() ?? "CN"}
                </AvatarFallback>
              </Avatar>
            </button>
            <AnimatePresence>
              {isProfileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="absolute right-0 top-12 max-h-[calc(100dvh-4rem)] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl bg-[#010158] p-4 text-left shadow-xl"
                >
                  <div className="absolute right-3 -top-1 h-4 w-4 rotate-45 bg-[#010158]" />
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenProfile?.();
                    }}
                    className="relative z-10 flex w-full items-center gap-3 text-left"
                  >
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarImage src={normalizeMediaUrl(user?.avatarUrl)} />
                      <AvatarFallback>
                        {user?.fullName?.slice(0, 2).toUpperCase() ?? "CN"}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 text-white">
                      <span className="block truncate text-xs font-bold">
                        {user?.fullName ?? "Your account"}
                      </span>
                      <span className="block truncate text-[10px]">
                        {user?.email ?? ""}
                      </span>
                    </span>
                  </button>
                  <div className="mt-4 flex h-10 items-center justify-center rounded-md bg-white text-sm font-extrabold text-[#0A0332]">
                    Upgrade to Yiedie
                    <span className="ml-2 rounded-md bg-[#FF9001] p-2 text-white">
                      Premium
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenProfile?.();
                    }}
                    className="mt-2 flex h-10 w-full items-center gap-5 rounded-md px-1 text-left transition-colors hover:bg-white/10"
                  >
                    <Icon
                      icon="iconamoon:profile-bold"
                      className="text-xl text-white"
                    />
                    <span className="flex h-full flex-1 items-center border-b border-[#453E3E] text-xs text-[#ACA9FF]">
                      User Profile
                    </span>
                  </button>
                  <div className="mt-2 flex h-10 items-center gap-5 px-1">
                    <Icon
                      icon="famicons:language-sharp"
                      className="text-xl text-white"
                    />
                    <label className="flex h-full flex-1 items-center justify-between border-b border-[#453E3E] text-xs text-[#ACA9FF]">
                      Language
                      <select
                        aria-label="Language"
                        defaultValue="English"
                        className="rounded-sm bg-[#252566] px-2 py-1 text-xs text-[#ACA9FF] outline-none"
                      >
                        <option value="English">English</option>
                      </select>
                    </label>
                  </div>
                  <div className="mt-2 flex h-10 items-center gap-5 px-1">
                    <Icon
                      icon="fluent:dark-theme-20-filled"
                      className="text-xl text-white"
                    />
                    <label className="flex h-full flex-1 items-center justify-between border-b border-[#453E3E] text-xs text-[#ACA9FF]">
                      Theme
                      <select
                        aria-label="Theme"
                        defaultValue="System"
                        className="rounded-sm bg-[#252566] px-2 py-1 text-xs text-[#ACA9FF] outline-none"
                      >
                        <option value="System">System</option>
                      </select>
                    </label>
                  </div>
                  <div className="mt-2 flex h-10 items-center gap-5 px-1 text-xs text-[#ACA9FF]">
                    <Icon
                      icon="griddy-icons:settings-filled"
                      className="text-xl text-white"
                    />
                    Settings
                  </div>
                  <div className="mt-2 flex h-10 items-center justify-between px-1 text-xs text-[#ACA9FF]">
                    <span className="flex items-center gap-5">
                      <Icon
                        icon="simple-icons:openproject"
                        className="text-xl text-white"
                      />
                      Manage plan
                    </span>
                    <span className="text-[#FF9001]">Free</span>
                  </div>
                  <div className="mt-2 flex h-10 items-center gap-4 border-y border-[#453E3E] px-1 text-xs text-[#ACA9FF]">
                    <Icon
                      icon="at-icons:arrow-uturn-left-up"
                      className="text-xl text-white"
                    />
                    Switch to a Professional
                  </div>
                  {logoutError && (
                    <p role="alert" className="mt-2 text-xs text-red-300">
                      {logoutError}
                    </p>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      disabled={isLoggingOut}
                      onClick={onLogout}
                      className="mt-2 flex h-10 w-full items-center gap-4 rounded-md px-1 text-left text-xs text-[#ACA9FF] transition-colors hover:bg-white/10 disabled:cursor-wait disabled:opacity-60"
                    >
                      <Icon
                        icon="solar:logout-3-bold-duotone"
                        className="text-xl text-white"
                      />
                      {isLoggingOut ? "Signing out..." : "Logout"}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      {isProfessional ? (
        <>
          <section className="mt-4 rounded-2xl bg-[#010158] p-5 text-white shadow-sm">
            <p className="text-sm text-white/75">
              {user?.role === "admin" ? "Platform overview" : "Your practice"}
            </p>
            <h1 className="mt-1 text-xl font-extrabold">
              Welcome, {user?.fullName ?? "back"}
            </h1>
            <p className="mt-2 text-sm text-white/80">
              {user?.role === "admin"
                ? "Keep up with appointments and conversations across your community."
                : "Stay on top of your client conversations and upcoming sessions."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-2xl font-extrabold">
                  {upcomingAppointments.length}
                </p>
                <p className="text-xs text-white/75">Upcoming appointments</p>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-2xl font-extrabold">
                  {pendingAppointments.length}
                </p>
                <p className="text-xs text-white/75">Pending requests</p>
              </div>
            </div>
          </section>
          <section className="mt-4 rounded-2xl border border-[#ACA9FF] bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-extrabold text-[#000057]">
                {user?.role === "counsellor"
                  ? "Appointment requests"
                  : "Pending appointments"}
              </h2>
              {onViewAppointments && (
                <button
                  type="button"
                  onClick={onViewAppointments}
                  className="shrink-0 text-xs font-semibold text-[#1900FF]"
                >
                  View all
                </button>
              )}
            </div>
            {pendingAppointments.length ? (
              <div className="mt-2 space-y-2">
                {pendingAppointments.slice(0, 3).map((booking) => (
                  <div key={booking.id} className="rounded-xl bg-[#F0EFFC] p-3">
                    <p className="truncate text-sm font-bold text-[#0A0332]">
                      {user?.role === "counsellor"
                        ? booking.clientName
                        : booking.counsellorName}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {new Date(booking.startsAt).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    {booking.note && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {booking.note}
                      </p>
                    )}
                    {user?.role === "counsellor" && onUpdateAppointment && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={busyBookingIds.includes(booking.id)}
                          onClick={() =>
                            onUpdateAppointment(booking, "confirmed")
                          }
                          className="rounded-lg bg-[#000057] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyBookingIds.includes(booking.id)}
                          onClick={() =>
                            onUpdateAppointment(booking, "cancelled")
                          }
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No pending appointment requests.
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <div className="flex gap-2 pt-2">
            <button className="text-xs border w-20 rounded-2xl py-2 bg-[#F2F2F2] ">
              For You
            </button>
            <button className="text-xs border w-20 rounded-2xl py-2 bg-[#010158] text-white">
              Trending
            </button>
          </div>
          <div className="h-40 relative rounded-2xl border overflow-hidden mt-4">
            <img
              src={Images[4]}
              alt="hero"
              className="rounded-2xl object-cover h-40 w-full"
            />
            <div className=" absolute top-10 left-5">
              <p className="text-xl text-white font-bold">
                Help Shape your <br /> relationship
              </p>
            </div>
            <div className=" absolute bottom-5 left-5">
              <button className="bg-[#FF9001] text-white px-4 py-2 rounded-2xl">
                Contact Us
              </button>
            </div>
            <div className="h-1.5 w-40 absolute bottom-14 right-0 -mr-15 -rotate-49  bg-[#f0f0f0] " />
          </div>
          <div className="flex mt-2 justify-between">
            <p className="font-extrabold">Discover</p>
            <p className="text-xs">see all</p>
          </div>
          <div className="flex gap-2 mt-4 ">
            <button className="border border-[#ACA9FF] text-[#000057] font-bold h-10 text-xs  px-4 py-2 rounded-2xl">
              Health & Wellness
            </button>
            <button className="border border-[#ACA9FF] text-[#000057] font-bold h-10 text-xs  px-4 py-2 rounded-2xl">
              Education
            </button>
            <button className="border border-[#ACA9FF] text-[#000057] font-bold h-10 text-xs px-4 py-2 rounded-2xl">
              Relationship
            </button>
          </div>
          <div className="rounded-2xl mt-5 border border-gray-200 bg-color6 overflow-hidden py-4 px-4 sm:px-8 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5">
            <div className="flex justify-between">
              <p className="text-white font-extrabold">Anxiety Test</p>
              <p className="text-white/80 text-sm font-medium">Ads</p>
            </div>
            <div className="flex justify-between mt-2">
              <div className="w-full">
                <p className="text-white text-sm sm:text-base">
                  Have you been feeling particularly Anxious? Why not check it?
                </p>
              </div>
              <div className="w-full relative flex items-center justify-center group cursor-pointer">
                <div className="w-29 rounded-[60px] h-29 z-40 bg-white overflow-hidden shadow-lg ">
                  <img
                    src={Images[3]}
                    className="w-full h-full object-cover rounded-[60px] transition-transform duration-500 group-hover:scale-110"
                    alt=""
                  />
                </div>
                <div className="w-29  h-29 bg-[#FF7DCD] absolute top-0 right-3 z-15 rounded-full opacity-80 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"></div>
                <div className="w-29  h-29 bg-[#E4F2FF] absolute -bottom-20 left-7 rounded-[60px] opacity-80 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"></div>
              </div>
            </div>
          </div>
        </>
      )}

      <section className="mt-5 rounded-2xl border border-[#ACA9FF] bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-[#000057]">Messages</h2>
          {onViewMessages && (
            <button
              type="button"
              onClick={onViewMessages}
              className="text-xs font-semibold text-[#1900FF]"
            >
              View all
            </button>
          )}
        </div>
        {recentConversations.length ? (
          <div className="mt-2 divide-y divide-slate-100">
            {recentConversations.map((conversation) => {
              const latestMessage = conversation.latestMessage;
              const name = conversationName(conversation);
              const otherMember = conversation.members.find(
                (member) => member.id !== user?.id,
              );
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => onOpenMessage?.(conversation.id)}
                  className="flex w-full items-center gap-3 py-3 text-left"
                >
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage
                      src={normalizeMediaUrl(
                        conversation.kind === "direct"
                          ? otherMember?.avatarUrl
                          : undefined,
                      )}
                      alt={`${name} profile picture`}
                    />
                    <AvatarFallback>
                      {name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#0A0332]">
                      {name}
                    </span>
                    <span className="block truncate text-xs text-slate-600">
                      {latestMessage?.body}
                    </span>
                  </span>
                  {latestMessage && (
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {new Date(latestMessage.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            Your recent messages will appear here.
          </p>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-[#ACA9FF] bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-[#000057]">Appointments</h2>
          {onViewAppointments && (
            <button
              type="button"
              onClick={onViewAppointments}
              className="text-xs font-semibold text-[#1900FF]"
            >
              View all
            </button>
          )}
        </div>
        {upcomingAppointments.length ? (
          <div className="mt-2 space-y-2">
            {upcomingAppointments.slice(0, 3).map((booking) => (
              <button
                key={booking.id}
                type="button"
                onClick={() => onOpenAppointment?.(booking)}
                className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#F0EFFC] p-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-[#0A0332]">
                    {user?.role === "counsellor"
                      ? booking.clientName
                      : booking.counsellorName}
                  </span>
                  <span className="mt-1 block text-xs text-slate-600">
                    {new Date(booking.startsAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold capitalize text-[#000057]">
                  {booking.status}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            No upcoming appointments.
          </p>
        )}
      </section>
      <div className="mobile-version-calendar mt-4 flex w-full flex-col gap-6 overflow-hidden rounded-2xl bg-white">
        <Calendar />
        {user?.role === "client" && onBookAppointment && (
          <button
            type="button"
            onClick={onBookAppointment}
            className="h-20 -mt-10 w-full cursor-pointer rounded-t-none rounded-b-3xl bg-[#000057] text-3xl font-bold text-white transition-all duration-300 hover:bg-[#1500d6] hover:shadow-lg hover:tracking-wide active:scale-98"
          >
            Book Appointment
          </button>
        )}
        {user?.role === "counsellor" && onManageAvailability && (
          <button
            type="button"
            onClick={onManageAvailability}
            className="h-20 -mt-10 w-full cursor-pointer rounded-t-none rounded-b-3xl bg-[#000057] text-2xl font-bold text-white transition-all duration-300 hover:bg-[#1500d6] hover:shadow-lg active:scale-98"
          >
            Manage availability
          </button>
        )}
        {user?.role === "admin" && onViewAppointments && (
          <button
            type="button"
            onClick={onViewAppointments}
            className="h-20 -mt-10 w-full cursor-pointer rounded-t-none rounded-b-3xl bg-[#000057] text-2xl font-bold text-white transition-all duration-300 hover:bg-[#1500d6] hover:shadow-lg active:scale-98"
          >
            Review Appointments
          </button>
        )}
      </div>
      <nav className="mobile-dashboard-tabs" aria-label="Dashboard sections">
        {mobileDashboardTabs.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            className={({ isActive }) =>
              `mobile-dashboard-tab${isActive ? " is-active" : ""}`
            }
          >
            <Icon icon={icon} className="text-xl" />
            <span>{label}</span>
            <LiveBadge
              count={
                to === "/dashboard/feeds"
                  ? activity.feed
                  : to === "/dashboard/messages"
                    ? activity.messages
                    : to === "/home"
                      ? activity.appointments
                      : 0
              }
            />
          </NavLink>
        ))}
        {(onManageAvailability || onBookAppointment || onViewAppointments) && (
          <button
            type="button"
            onClick={
              user?.role === "client"
                ? onBookAppointment
                : user?.role === "counsellor"
                  ? onManageAvailability
                  : onViewAppointments
            }
            className="mobile-dashboard-tab"
          >
            <Icon icon="akar-icons:schedule" className="text-xl" />
            <span>Schedule</span>
          </button>
        )}
        <NavLink
          to="/profile"
          aria-label="Settings"
          className={({ isActive }) =>
            `mobile-dashboard-tab${isActive ? " is-active" : ""}`
          }
        >
          <Icon icon="uil:setting" className="text-xl" />
          <span>Settings</span>
        </NavLink>
      </nav>
    </div>
  );
};

export default MobileVersion;
