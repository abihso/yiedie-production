import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Edit, LoaderCircle, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, normalizeMediaUrl, type User } from "../../lib/api";
import { PasswordInput } from "../../components/password-input";
import { MobileBottomNav } from "../../components/mobile-bottom-nav";

type ProfileDraft = {
  firstName: string;
  middleName: string;
  lastName: string;
};

type ProfileSection = "profile" | "security";

const emptyDraft: ProfileDraft = {
  firstName: "",
  middleName: "",
  lastName: "",
};

function toDraft(user: User): ProfileDraft {
  const parts = user.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? "";
  const lastName = parts.length > 1 ? (parts.pop() ?? "") : "";
  return {
    firstName,
    middleName: parts.join(" "),
    lastName,
  };
}

const fieldClassName =
  "mt-1 w-full min-w-0 rounded-lg border px-3 py-3 text-base font-normal text-[#7A7B7B] disabled:bg-gray-50 disabled:opacity-70 md:px-1 md:text-[10px]";

function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeSection, setActiveSection] = useState<ProfileSection>("profile");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [securityError, setSecurityError] = useState("");
  const [securitySuccess, setSecuritySuccess] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    api
      .me()
      .then((currentUser) => {
        if (cancelled) return;
        setUser(currentUser);
        setDraft(toDraft(currentUser));
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load your profile.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const beginEditing = () => {
    if (!user) return;
    setDraft(toDraft(user));
    setError("");
    setSuccess("");
    setEditing(true);
  };

  const cancelEditing = () => {
    if (user) setDraft(toDraft(user));
    setEditing(false);
    setError("");
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updatedUser = await api.updateMe({
        fullName: [draft.firstName, draft.middleName, draft.lastName]
          .map((part) => part.trim())
          .filter(Boolean)
          .join(" "),
      });
      setUser(updatedUser);
      setDraft(toDraft(updatedUser));
      setEditing(false);
      setSuccess("Profile updated.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save your profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (changingPassword) return;
    setSecurityError("");
    setSecuritySuccess("");
    if (newPassword !== confirmPassword) {
      setSecurityError("The new passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSecuritySuccess("Password updated successfully.");
    } catch (requestError) {
      setSecurityError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update your password.",
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const uploadProfilePicture = async (event: ChangeEvent<HTMLInputElement>) => {
    const image = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!image) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(image.type)) {
      setError("Choose a JPEG, PNG, WebP, or GIF image.");
      return;
    }
    if (image.size > 5 * 1024 * 1024) {
      setError("Choose an image smaller than 5 MB.");
      return;
    }

    const preview = URL.createObjectURL(image);
    setAvatarPreview(preview);
    setAvatarUploading(true);
    setError("");
    setSuccess("");
    try {
      const updatedUser = await api.uploadAvatar(image);
      setUser(updatedUser);
      setSuccess("Profile picture updated.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to upload your profile picture.",
      );
    } finally {
      URL.revokeObjectURL(preview);
      setAvatarPreview("");
      setAvatarUploading(false);
    }
  };

  const deleteAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (deletingAccount || deleteConfirmation !== "DELETE") return;

    setDeletingAccount(true);
    setDeleteError("");
    try {
      await api.deleteAccount(deletePassword);
      window.location.href = "/";
    } catch (requestError) {
      setDeleteError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete your account.",
      );
      setDeletingAccount(false);
    }
  };

  const initials = user?.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const roleLabel = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "";

  return (
    <div className="relative flex min-h-screen justify-center px-4 pt-4 pb-24 sm:px-6 sm:pt-8 md:px-0 md:pb-8">
      <div className="grid w-full max-w-7xl grid-cols-12 items-start gap-4 lg:w-[80%]">
        <div className="col-span-12 flex h-full flex-row flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-3 shadow-sm md:col-span-2 md:flex-col md:items-stretch md:justify-between md:rounded-3xl md:p-4">
          <div className="flex flex-row flex-wrap gap-2 md:flex-col md:gap-5">
            <button
              type="button"
              onClick={() => setActiveSection("profile")}
              className={`w-fit rounded-lg px-3 py-2 text-left text-xs font-bold ${activeSection === "profile" ? "bg-[#f8eede60] text-[#2F88FF]" : "text-[#7A7B7B]"}`}
            >
              My Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection("security");
                setSecurityError("");
                setSecuritySuccess("");
              }}
              className={`w-fit rounded-lg px-3 py-2 text-left text-xs font-bold ${activeSection === "security" ? "bg-[#f8eede60] text-[#2F88FF]" : "text-[#7A7B7B]"}`}
            >
              Security
            </button>
          </div>
          <button
            type="button"
            disabled={!user || loading}
            onClick={() => {
              setDeletePassword("");
              setDeleteConfirmation("");
              setDeleteError("");
              setDeleteDialogOpen(true);
            }}
            className="rounded-lg px-2 py-2 text-left text-xs font-bold text-red-600 disabled:opacity-50 md:px-0"
          >
            Delete Account
          </button>
        </div>

        <div className="col-span-12 flex h-full flex-col justify-between font-extrabold md:col-span-10">
          <div>
            <div className="flex justify-between items-center">
              <p className="text-lg sm:text-xl">{activeSection === "security" ? "Security" : "My Profile"}</p>
              {activeSection === "profile" && user && !editing && (
                <Button type="button" onClick={beginEditing} className="min-h-10">
                  Edit <Edit className="h-3 w-3" />
                </Button>
              )}
            </div>

            {error && !user && (
              <p role="alert" className="mt-3 text-sm font-normal text-red-600">
                {error} <Link to="/">Return to sign in</Link>
              </p>
            )}

            <div className="mt-4 flex min-h-24 items-center gap-3 rounded-2xl border border-[#D5E7FF] bg-[#EBF3FF] px-4 py-3 shadow-sm sm:px-7">
              <div className="relative">
                {loading ? (
                  <Skeleton className="h-16 w-16 rounded-full sm:h-18 sm:w-18" />
                ) : (
                  <Avatar className="h-16 w-16 shrink-0 sm:h-18 sm:w-18">
                    <AvatarImage
                      src={avatarPreview || normalizeMediaUrl(user?.avatarUrl)}
                      alt="Profile picture"
                    />
                    <AvatarFallback>{initials || "U"}</AvatarFallback>
                  </Avatar>
                )}
                <button
                  type="button"
                  aria-label="Change profile picture"
                  title="Change profile picture"
                  disabled={!user || loading || avatarUploading}
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute flex h-6 w-6 items-center justify-center rounded-md bg-[#010DE2] text-white bottom-1 -right-1 disabled:opacity-60 shadow-sm"
                >
                  {avatarUploading ? (
                    <LoaderCircle className="h-3 w-3 animate-spin" />
                  ) : (
                    <Edit className="h-3 w-3" />
                  )}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={uploadProfilePicture}
                  tabIndex={-1}
                />
              </div>
              <div className="min-w-0 flex-1">
                {loading ? <Skeleton className="h-4 w-40 max-w-full" /> : <p className="truncate text-sm font-bold sm:text-base">{user?.fullName || "User"}</p>}
                {loading ? <Skeleton className="mt-2 h-3 w-48 max-w-full" /> : (
                <p className="truncate text-xs font-bold text-[#7A7B7B]">
                  {user?.email ?? ""}
                </p>
                )}
                {loading ? <Skeleton className="mt-2 h-3 w-16" /> : <p className="text-xs font-bold text-[#7A7B7B]">
                  {roleLabel}
                </p>}
              </div>
            </div>

            {loading ? (
              <div role="status" aria-label="Loading profile details" className="mt-4 rounded-2xl border bg-white p-4 shadow-sm">
                <Skeleton className="h-5 w-40" />
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="space-y-2">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-11 w-full rounded-lg" />
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-11 w-full rounded-lg" />
                </div>
              </div>
            ) : activeSection === "profile" ? (
              <form onSubmit={saveProfile}>
                <div className="mt-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-4">
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-3 sm:mt-4">
                    <p className="text-base">Personal Information</p>
                    {editing && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          <X className="h-3 w-3" /> Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                          {saving ? (
                            <LoaderCircle className="h-3 w-3 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3" />
                          )}
                          {saving ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:gap-4">
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-4 sm:text-[10px]">
                      First Name
                      <input
                        required
                        value={draft.firstName}
                        disabled={!editing || saving}
                        onChange={(event) =>
                          setDraft({ ...draft, firstName: event.target.value })
                        }
                        className={fieldClassName}
                      />
                    </label>
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-4 sm:text-[10px]">
                      Middle Name
                      <input
                        value={draft.middleName}
                        disabled={!editing || saving}
                        onChange={(event) =>
                          setDraft({ ...draft, middleName: event.target.value })
                        }
                        className={fieldClassName}
                      />
                    </label>
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-4 sm:text-[10px]">
                      Last Name
                      <input
                        value={draft.lastName}
                        disabled={!editing || saving}
                        onChange={(event) =>
                          setDraft({ ...draft, lastName: event.target.value })
                        }
                        className={fieldClassName}
                      />
                    </label>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:gap-4">
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-6 sm:text-[10px]">
                      Date of birth
                      <input
                        disabled
                        placeholder="Not available"
                        className={fieldClassName}
                      />
                    </label>
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-3 sm:text-[10px]">
                      Phone Number
                      <input
                        disabled
                        placeholder="Not available"
                        className={fieldClassName}
                      />
                    </label>
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-3 sm:text-[10px]">
                      Other Number
                      <input
                        disabled
                        placeholder="Not available"
                        className={fieldClassName}
                      />
                    </label>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:gap-4">
                    <label className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-12 sm:text-[10px]">
                      Email
                      <input
                        type="email"
                        value={user?.email ?? ""}
                        readOnly
                        placeholder={loading ? "Loading..." : ""}
                        className={fieldClassName}
                      />
                    </label>
                  </div>
                  {(error || success) && user && (
                    <p
                      role={error ? "alert" : "status"}
                      className={`mt-3 text-xs font-semibold ${error ? "text-red-600" : "text-green-700"}`}
                    >
                      {error || success}
                    </p>
                  )}
                </div>

                
              </form>
            ) : (
              <section className="mt-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-4">
                <h2 className="text-base font-bold">Change Password</h2>
                <p className="mt-1 text-xs font-normal text-[#7A7B7B]">
                  Enter your current password and choose a new one.
                </p>
                <form onSubmit={changePassword} className="mt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:gap-4">
                    <div className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-12 sm:text-[10px]">
                      <label htmlFor="change-current-password">
                        Current Password
                      </label>
                      <PasswordInput
                        id="change-current-password"
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        disabled={changingPassword}
                        onChange={(event) =>
                          setCurrentPassword(event.target.value)
                        }
                        className={fieldClassName}
                      />
                    </div>
                    <div className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-6 sm:text-[10px]">
                      <label htmlFor="change-new-password">New Password</label>
                      <PasswordInput
                        id="change-new-password"
                        autoComplete="new-password"
                        minLength={10}
                        maxLength={72}
                        required
                        value={newPassword}
                        disabled={changingPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        className={fieldClassName}
                      />
                    </div>
                    <div className="col-span-1 text-xs font-bold text-[#7A7B7B] sm:col-span-6 sm:text-[10px]">
                      <label htmlFor="change-confirm-password">
                        Confirm New Password
                      </label>
                      <PasswordInput
                        id="change-confirm-password"
                        autoComplete="new-password"
                        minLength={10}
                        maxLength={72}
                        required
                        value={confirmPassword}
                        disabled={changingPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        className={fieldClassName}
                      />
                    </div>
                  </div>
                  {(securityError || securitySuccess) && (
                    <p
                      role={securityError ? "alert" : "status"}
                      className={`mt-3 text-xs font-semibold ${securityError ? "text-red-600" : "text-green-700"}`}
                    >
                      {securityError || securitySuccess}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={changingPassword}
                    className="mt-4"
                  >
                    {changingPassword ? (
                      <LoaderCircle className="h-3 w-3 animate-spin" />
                    ) : (
                      <Save className="h-3 w-3" />
                    )}
                    {changingPassword ? "Updating..." : "Update Password"}
                  </Button>
                </form>
              </section>
            )}
          </div>
        </div>
      </div>

      {deleteDialogOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border bg-white p-4 shadow-2xl sm:p-6"
          >
            <h2 id="delete-account-title" className="font-bold text-red-700">
              Delete Account
            </h2>
            <p className="mt-2 text-sm font-normal text-[#7A7B7B]">
              This permanently removes your sign-in access and anonymizes your
              profile. Existing appointments and shared messages are retained
              under “Deleted user”.
            </p>
            <form onSubmit={deleteAccount} className="mt-4">
              <div className="block text-xs font-bold text-[#7A7B7B]">
                <label htmlFor="delete-current-password">
                  Current Password
                </label>
                <PasswordInput
                  id="delete-current-password"
                  autoComplete="current-password"
                  required
                  minLength={10}
                  value={deletePassword}
                  disabled={deletingAccount}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  className={fieldClassName}
                />
              </div>
              <label className="mt-4 block text-xs font-bold text-[#7A7B7B]">
                Type DELETE to confirm
                <input
                  required
                  value={deleteConfirmation}
                  disabled={deletingAccount}
                  onChange={(event) =>
                    setDeleteConfirmation(event.target.value)
                  }
                  className={fieldClassName}
                />
              </label>
              {deleteError && (
                <p role="alert" className="mt-3 text-xs text-red-600">
                  {deleteError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteDialogOpen(false)}
                  disabled={deletingAccount}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={deletingAccount || deleteConfirmation !== "DELETE"}
                >
                  {deletingAccount ? "Deleting..." : "Delete account"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      <MobileBottomNav />
    </div>
  );
}

export default Profile;
