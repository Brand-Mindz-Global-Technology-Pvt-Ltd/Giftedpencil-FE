

import { memo, useState } from "react";
import {
  Pencil,
  X,
  Globe,
  User,
  Mail,
  Clock,
  Lock,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  FaFacebook as Facebook,
  FaInstagram as Instagram,
  FaLinkedin as Linkedin,
  FaTwitter as Twitter,
  FaGithub as Github,
} from "react-icons/fa";
import { useProfile } from "../../../context/ProfileContext";
import ProfileAvatar from "./ProfileAvatar";
import {
  getProfileImageSource,
  getProfileInitials,
} from "./profileImageUtils";

const SOCIAL_CONFIG = {
  facebook: { icon: Facebook, label: "Facebook" },
  instagram: { icon: Instagram, label: "Instagram" },
  linkedin: { icon: Linkedin, label: "LinkedIn" },
  twitter: { icon: Twitter, label: "Twitter" },
  github: { icon: Github, label: "GitHub" },
  website: { icon: Globe, label: "Website" },
};

function ProfileCard({ title }) {
  const { profile, email, changePassword, loading } = useProfile();
  const adminId = (() => {
    try {
      const adminRaw = localStorage.getItem("admin");
      return adminRaw ? JSON.parse(adminRaw).id : null;
    } catch {
      return null;
    }
  })();

  const [copied, setCopied] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleCopy = async () => {
    if (!adminId) return;
    await navigator.clipboard.writeText(String(adminId));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !password || !confirmPassword) {
      alert("All fields are required");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    try {
      await changePassword({
        currentPassword,
        newPassword: password,
        confirmPassword,
      });
      alert("Password updated successfully");
      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const resolvedFirstName =
    profile?.firstName ||
    profile?.profile?.firstName ||
    (profile?.full_name ? profile.full_name.trim().split(/\s+/)[0] : "") ||
    profile?.username ||
    "";
  const resolvedLastName =
    profile?.lastName ||
    profile?.profile?.lastName ||
    (profile?.full_name ? profile.full_name.trim().split(/\s+/).slice(1).join(" ") : "") ||
    "";
  const displayName =
    [resolvedFirstName, resolvedLastName].filter(Boolean).join(" ") ||
    profile?.full_name ||
    profile?.username ||
    "Admin User";
  const displayEmail = email || profile?.email || "—";
  const socialLinks = profile?.socialLinks || profile?.profile?.socialLinks || {};
  const activeSocialEntries = Object.entries(socialLinks).filter(
    ([key, url]) => Boolean(url && SOCIAL_CONFIG[key])
  );
  const profileImageUrl = getProfileImageSource(profile);
  const initials = getProfileInitials({
    firstName: resolvedFirstName,
    lastName: resolvedLastName,
    fullName: profile?.full_name || profile?.username,
    email: email || profile?.email,
  });
  const formattedAdminId = adminId
    ? String(adminId).length > 15
      ? `${String(adminId).slice(0, 15)}...`
      : String(adminId)
    : "—";

  return (
    <aside className="rounded-xl bg-white p-5 sm:p-6 shadow-sm">
      <h2 className="mb-5 font-semibold text-gray-800">{title}</h2>

      <div className="flex flex-col items-center text-center pb-5 border-b border-gray-100">
        <ProfileAvatar
          src={profileImageUrl}
          alt={displayName}
          initials={initials}
          size="lg"
          className="ring-2 ring-[#FAECE0] ring-offset-2"
        />

        <div className="mt-4 flex items-center justify-center gap-2 font-bold text-gray-800 text-base">
          <User size={16} className="shrink-0 text-gray-500" />
          <span className="break-words">{displayName}</span>
        </div>

        <div className="mt-1.5 flex items-center justify-center gap-2 text-sm text-gray-600">
          <Mail size={15} className="shrink-0 text-gray-400" />
          <span className="break-all">{displayEmail}</span>
        </div>

        <div className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-green-700 font-medium">
          <Clock size={13} className="shrink-0" />
          <span>Just now</span>
        </div>
      </div>

      <div className="mt-4 flex w-full justify-between items-center rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
        <span className="truncate pr-2 text-gray-600">
          User ID: {formattedAdminId}
        </span>
        <div className="h-4 w-px bg-gray-300 shrink-0"></div>
        <button
          onClick={handleCopy}
          className="ml-2 text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {activeSocialEntries.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {activeSocialEntries.map(([key, url]) => {
            const Icon = SOCIAL_CONFIG[key].icon;
            return (
              <SocialIcon
                key={key}
                label={SOCIAL_CONFIG[key].label}
                link={url}
              >
                <Icon size={16} />
              </SocialIcon>
            );
          })}
        </div>
      )}

      <div className="mt-5 pt-4 border-t border-gray-100">
        <div className="flex items-center justify-between text-sm font-medium">
          <span className="flex items-center gap-2">
            <Lock size={16} /> Change Password
          </span>

          <button
            onClick={() => setShowPasswordForm((p) => !p)}
            className="p-1 rounded-md hover:bg-gray-100"
          >
            {showPasswordForm ? <X size={18} /> : <Pencil size={18} />}
          </button>
        </div>

        {showPasswordForm && (
          <div className="mt-4 space-y-3">
            <PasswordInput
              value={currentPassword}
              onChange={setCurrentPassword}
              show={showCurrentPassword}
              toggle={() => setShowCurrentPassword((p) => !p)}
              placeholder="Current password"
            />

            <PasswordInput
              value={password}
              onChange={setPassword}
              show={showPassword}
              toggle={() => setShowPassword((p) => !p)}
              placeholder="New password"
            />

            <PasswordInput
              value={confirmPassword}
              onChange={setConfirmPassword}
              show={showConfirmPassword}
              toggle={() => setShowConfirmPassword((p) => !p)}
              placeholder="Confirm password"
            />

            <button
              onClick={handleChangePassword}
              disabled={loading}
              className="w-full rounded-md bg-blue-600 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </div>
        )}
      </div>

      <div className="mt-6">
        <button
          className="flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 transition bg-red-500 text-white hover:bg-red-600 disabled:opacity-60"
        >
          <Trash2 size={16} />
          Delete User
        </button>
      </div>
    </aside>
  );
}

export default memo(ProfileCard);

/* ===============================
   SUPPORT COMPONENTS
   =============================== */

const SocialIcon = memo(({ label, link, children }) => (
  <a
    href={link}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={label}
    className="rounded-full bg-gray-100 p-2 text-gray-600 hover:bg-gray-200 transition"
  >
    {children}
  </a>
));

const PasswordInput = memo(({ value, onChange, show, toggle, placeholder }) => (
  <div className="relative">
    <input
      type={show ? "text" : "password"}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border px-3 py-2 text-sm pr-10"
    />
    <button
      type="button"
      onClick={toggle}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
    >
      {show ? <Eye size={16} /> : <EyeOff size={16} />}
    </button>
  </div>
));
