import { useState } from "react";
import { User } from "lucide-react";
import { resolveAdminImageUrl } from "./profileImageUtils";

/**
 * Renders a circular profile avatar with automatic fallback to initials or icon.
 */
export default function ProfileAvatar({
  src,
  alt = "Admin profile",
  initials = "",
  size = "md",
  className = "",
}) {
  const resolvedSrc = resolveAdminImageUrl(src);
  const [failedSrc, setFailedSrc] = useState("");
  const imgError = Boolean(resolvedSrc && failedSrc === resolvedSrc);

  const sizeClass =
    size === "lg" ? "admin-profile-avatar-lg text-2xl" : "admin-profile-avatar-md text-lg";
  const iconSize = size === "lg" ? 36 : 24;

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        onError={() => setFailedSrc(resolvedSrc)}
        className={`${sizeClass} rounded-full object-cover ${className}`.trim()}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`${sizeClass} rounded-full flex items-center justify-center bg-[#FFF7F1] text-[#7E3540] border border-[#FAECE0] font-semibold select-none ${className}`.trim()}
    >
      {initials ? (
        <span>{initials}</span>
      ) : (
        <User size={iconSize} strokeWidth={1.75} aria-hidden="true" />
      )}
    </div>
  );
}
