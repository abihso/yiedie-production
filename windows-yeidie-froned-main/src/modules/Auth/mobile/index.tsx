import { useState, type FormEvent } from "react";
import { Icon } from "@iconify/react";
import { api } from "../../../lib/api";

type AuthMethod = "email" | "phone";

const Login = () => {
  const [method, setMethod] = useState<AuthMethod>("email");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    setIsSubmitting(true);
    try {
      const user = await api.login(identifier, password, method);
      window.location.href =
        user.role === "client"
          ? "/dashboard/feeds"
          : user.role === "counsellor"
            ? "/dashboard/counsellor"
            : "/dashboard/admin";
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to sign in.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen pb-10">
      <header className="mt-5 flex h-12 items-center justify-between bg-[#F7F7F7] px-4">
        <button type="button" aria-label="More options">
          <Icon icon="carbon:overflow-menu-vertical" width="24" height="24" />
        </button>
        <div className="flex gap-2">
          <button type="button" aria-label="Notifications">
            <Icon
              icon="material-symbols-light:notifications-outline-sharp"
              width="24"
              height="24"
            />
          </button>
          <button type="button" aria-label="Messages">
            <Icon icon="ant-design:message-outlined" width="24" height="24" />
          </button>
        </div>
      </header>

      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Sign in method"
          className="mt-3 flex h-12 w-[90%] max-w-md items-center rounded-2xl bg-[#F7F7F7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={method === "email"}
            onClick={() => setMethod("email")}
            className={`h-full w-1/2 rounded-2xl transition-colors ${
              method === "email" ? "bg-[#000057] text-white" : "text-[#938585]"
            }`}
          >
            Email
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === "phone"}
            onClick={() => setMethod("phone")}
            className={`h-full w-1/2 rounded-2xl transition-colors ${
              method === "phone" ? "bg-[#000057] text-white" : "text-[#938585]"
            }`}
          >
            Phone
          </button>
        </div>
      </div>

      <main className="flex justify-center">
        <div className="mt-5 mb-10 w-[90%] max-w-md rounded-2xl border border-[#d1d1d1b2] bg-[#F7F7F7] p-4 pb-10">
          <h1 className="text-5xl font-bold leading-tight text-[#FEAD01]">
            Welcome
            <br />
            Back
          </h1>
          <p className="mt-5 text-base font-bold text-[#01032D]">
            Enter your {method} and password to log in
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="identifier" className="sr-only">
                {method === "email" ? "Email" : "Phone number"}
              </label>
              <input
                id="identifier"
                type={method === "email" ? "email" : "tel"}
                autoComplete={method === "email" ? "username" : "tel"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={method === "email" ? "Email" : "+233 20 123 4567"}
                required
                className="min-h-11 w-full rounded-2xl border bg-[#F1F1F1] p-4 text-sm text-[#01032D]"
              />
            </div>

            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  required
                  className="min-h-11 w-full rounded-2xl border bg-[#F1F1F1] py-4 pr-12 pl-4 text-sm text-[#01032D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-3 flex h-8 w-8 items-center justify-center text-[#938585] hover:text-[#01032D]"
                >
                  <Icon
                    icon={
                      showPassword ? "mdi:eye-off-outline" : "mdi:eye-outline"
                    }
                    width="20"
                    height="20"
                  />
                </button>
              </div>
            </div>

            <div className="text-right text-xs text-[#01032D]">
              Forgot your password?{" "}
              <a href="/forget-password" className="font-bold text-[#FEAD01] hover:underline">
                Reset
              </a>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 min-h-12 w-full rounded-full bg-[#021856] p-3 text-xl font-bold text-white disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-black/30" />
            <span className="text-xs text-[#01032D]">Or continue with</span>
            <div className="h-px flex-1 bg-black/30" />
          </div>

          <div className="flex gap-2">
            <div className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border bg-white px-3 font-bold text-black">
              <Icon icon="logos:facebook" width="20" height="20" />
              <span>Facebook</span>
            </div>
            <div className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border bg-white px-3 font-bold text-black">
              <Icon icon="logos:google-icon" width="20" height="20" />
              <span>Gmail</span>
            </div>
          </div>
          <a
            href="/dashboard/feeds"
            className="mt-5 block text-center text-sm font-semibold text-[#000057] underline"
          >
            Browse the community feed as a guest
          </a>
        </div>
      </main>

      <footer className="space-y-1 text-center text-[10px] text-[#B2B4B9]">
        <div className="flex justify-center gap-3">
          <a href="#policies" className="hover:underline">
            policies
          </a>
          <a href="#support" className="hover:underline">
            Support
          </a>
          <a href="#help" className="hover:underline">
            Help center
          </a>
        </div>
        <p>Copyright © 2024-2025 AltBit Softwares. All rights reserved.</p>
        <p>counselling and consultation app</p>
      </footer>
    </div>
  );
};

export default Login;
