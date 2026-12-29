import { useState, type FormEvent } from "react";
import { Icon } from "@iconify/react";
import { api } from "../../../lib/api";

type AuthMethod = "email" | "phone";

interface RegisterFormData {
  role: string;
  firstName: string;
  middleName: string;
  lastName: string;
  identifier: string;
  password: string;
  confirmPassword: string;
}

const ROLE_OPTIONS = [
  { value: "client", label: "Student / Client" },
  { value: "counsellor", label: "Counsellor / Consultant" },
];

const RegisterMobile = () => {
  const [method, setMethod] = useState<AuthMethod>("email");
  const [formData, setFormData] = useState<RegisterFormData>({
    role: "",
    firstName: "",
    middleName: "",
    lastName: "",
    identifier: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField =
    (field: keyof RegisterFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setFormData((prev) => ({ ...prev, [field]: e.target.value }));
      if (error) setError("");
    };

  const handleMethodChange = (nextMethod: AuthMethod) => {
    setMethod(nextMethod);
    setFormData((prev) => ({ ...prev, identifier: "" }));
    setError("");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (formData.password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (formData.role !== "client" && formData.role !== "counsellor") {
      setError("Select a valid account role.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const fullName = `${formData.firstName} ${formData.middleName} ${formData.lastName}`
        .replace(/\s+/g, " ")
        .trim();
      const user = await api.register(
        fullName,
        formData.identifier,
        formData.password,
        formData.role,
        method,
      );
      window.location.href =
        user.role === "counsellor"
          ? "/dashboard/counsellor"
          : "/dashboard/feeds";
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create your account.",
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
            onClick={() => handleMethodChange("email")}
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
            onClick={() => handleMethodChange("phone")}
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
            Hi
            <br />
            there
          </h1>
          <p className="mt-5 text-sm font-bold text-[#01032D]">
            Join us for the best counselling and consultation experience.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="role" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                Role
              </label>
              <div className="relative">
                <select
                  id="role"
                  value={formData.role}
                  onChange={updateField("role")}
                  required
                  className="min-h-11 w-full appearance-none rounded-3xl border bg-[#F1F1F1] py-3 pr-12 pl-4 text-sm text-[#01032D]"
                >
                  <option value="" disabled className="text-[#000057]">
                    Select your role
                  </option>
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Icon
                  icon="mdi:chevron-down"
                  width="20"
                  height="20"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#938585]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                  First name
                </label>
                <input
                  id="firstName"
                  type="text"
                  autoComplete="given-name"
                  value={formData.firstName}
                  onChange={updateField("firstName")}
                  placeholder="First name"
                  required
                  className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] p-4 text-sm text-[#01032D] placeholder:text-[#000057]"
                />
              </div>

              <div>
                <label htmlFor="middleName" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                  Middle name
                </label>
                <input
                  id="middleName"
                  type="text"
                  autoComplete="additional-name"
                  value={formData.middleName}
                  onChange={updateField("middleName")}
                  placeholder="Middle name"
                  className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] p-4 text-sm text-[#01032D] placeholder:text-[#000057]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="lastName" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                Last name
              </label>
              <input
                id="lastName"
                type="text"
                autoComplete="family-name"
                value={formData.lastName}
                onChange={updateField("lastName")}
                placeholder="Last name"
                required
                className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] p-4 text-sm text-[#01032D] placeholder:text-[#000057]"
              />
            </div>

            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                {method === "email" ? "Email" : "Phone number"}
              </label>
              <input
                id="identifier"
                type={method === "email" ? "email" : "tel"}
                autoComplete={method === "email" ? "email" : "tel"}
                value={formData.identifier}
                onChange={updateField("identifier")}
                placeholder={method === "email" ? "Email" : "+233 20 123 4567"}
                required
                className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] p-4 text-sm text-[#01032D] placeholder:text-[#000057]"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={updateField("password")}
                  placeholder="Password"
                  required
                  className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] py-4 pr-12 pl-4 text-sm text-[#01032D] placeholder:text-[#000057]"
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

            <div>
              <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-extrabold text-[#000057]">
                Confirm password
              </label>
              <div className="relative flex items-center">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={updateField("confirmPassword")}
                  placeholder="Confirm password"
                  required
                  className="min-h-11 w-full rounded-3xl border bg-[#F1F1F1] py-4 pr-12 pl-4 text-sm text-[#01032D] placeholder:text-[#000057]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute right-3 flex h-8 w-8 items-center justify-center text-[#938585] hover:text-[#01032D]"
                >
                  <Icon
                    icon={
                      showConfirmPassword
                        ? "mdi:eye-off-outline"
                        : "mdi:eye-outline"
                    }
                    width="20"
                    height="20"
                  />
                </button>
              </div>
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
              {isSubmitting ? "Creating account…" : "Sign Up"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#01032D]">
            Already have an account?{" "}
            <a href="/" className="font-bold text-[#FEAD01] hover:underline">
              Sign in
            </a>
          </p>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-black/30" />
            <span className="text-xs text-[#01032D]">Or sign up with</span>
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

export default RegisterMobile;
