import { LogOut, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { api, normalizeMediaUrl } from "../lib/api";
import { useCalls } from "../features/calls/call-context";

type MobileAccountMenuProps = {
  label?: string;
  className?: string;
  iconClassName?: string;
  labelClassName?: string;
};

export function MobileAccountMenu({
  label = "Account",
  className = "mobile-bottom-nav-link",
  iconClassName,
  labelClassName,
}: MobileAccountMenuProps) {
  const navigate = useNavigate();
  const { user } = useCalls();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function closeMenu(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeMenu);
    return () => document.removeEventListener("pointerdown", closeMenu);
  }, [isOpen]);

  async function logout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await api.logout();
      navigate("/", { replace: true });
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
      setIsLoggingOut(false);
    }
  }

  return (
    <div ref={menuRef} className="mobile-account-menu-anchor">
      <button
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`${className}${isOpen ? " is-active" : ""}`}
      >
        <UserRound size={19} strokeWidth={2.2} className={iconClassName} />
        <span className={labelClassName}>{label}</span>
      </button>
      {isOpen && (
        <div className="mobile-account-menu">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarImage
                src={normalizeMediaUrl(user?.avatarUrl)}
                alt="Profile picture"
              />
              <AvatarFallback>
                {user?.fullName?.slice(0, 2).toUpperCase() || "US"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0A0332]">
                {user?.fullName || "Your account"}
              </p>
              <p className="truncate text-xs text-slate-500">
                {user?.email || ""}
              </p>
            </div>
          </div>
          <NavLink
            to="/profile"
            onClick={() => setIsOpen(false)}
            className="mt-3 block rounded-lg px-3 py-2 text-sm font-semibold text-[#0A0332] hover:bg-[#F0EFFC]"
          >
            View profile
          </NavLink>
          {logoutError && (
            <p role="alert" className="mt-2 px-3 text-xs text-red-600">
              {logoutError}
            </p>
          )}
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={() => void logout()}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
          >
            <LogOut size={17} />
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
