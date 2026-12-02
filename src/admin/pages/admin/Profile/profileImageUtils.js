const INVALID_PLACEHOLDER_URLS = new Set([
  "https://prourls.link/9hrWiS",
  "null",
  "undefined",
]);

/**
 * Resolves an admin profile image value into a valid image URL or empty string.
 */
export function resolveAdminImageUrl(rawValue) {
  const candidate =
    typeof rawValue === "string"
      ? rawValue
      : rawValue && typeof rawValue === "object"
        ? rawValue.url || rawValue.src || ""
        : "";

  const trimmed = String(candidate || "").trim();
  if (!trimmed || INVALID_PLACEHOLDER_URLS.has(trimmed)) {
    return "";
  }

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  const baseUrl =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    "http://localhost:5000";
  const cleanBase = String(baseUrl).replace(/\/+$/, "");
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Extracts and resolves the profile image URL from an admin profile payload.
 */
export function getProfileImageSource(profile) {
  if (!profile || typeof profile !== "object") return "";
  return resolveAdminImageUrl(
    profile.profileImage?.url ||
      (typeof profile.profileImage === "string" ? profile.profileImage : "") ||
      profile.avatar_url ||
      profile.avatar ||
      profile.profile_image ||
      profile.profile?.avatar_url ||
      ""
  );
}

/**
 * Builds 1-2 uppercase initials from available name/email fields.
 */
export function getProfileInitials({
  firstName = "",
  lastName = "",
  fullName = "",
  email = "",
} = {}) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  if (first && last) {
    return `${first[0]}${last[0]}`.toUpperCase();
  }

  const combined = String(fullName || first || last || "").trim();
  if (combined) {
    const parts = combined.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  const cleanEmail = String(email || "").trim();
  if (cleanEmail) {
    return cleanEmail[0].toUpperCase();
  }

  return "";
}
