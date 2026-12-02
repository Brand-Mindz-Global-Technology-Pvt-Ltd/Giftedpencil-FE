

import { useState, useEffect } from "react";
import { Pencil, Save, X } from "lucide-react";
import {
  User,
  Mail,
  Phone,
  Globe,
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

const FIELD_TEMPLATE = [
  { key: "profileImage", label: "Profile Image", type: "image", value: "" },
  { key: "firstName", label: "First Name", value: "", icon: User },
  { key: "lastName", label: "Last Name", value: "", icon: User },
  { key: "email", label: "Email Address", value: "", icon: Mail },
  { key: "phone", label: "Phone Number", value: "", icon: Phone },
  { key: "facebook", label: "Facebook", value: "", icon: Facebook },
  { key: "instagram", label: "Instagram", value: "", icon: Instagram },
  { key: "linkedin", label: "LinkedIn", value: "", icon: Linkedin },
  { key: "twitter", label: "Twitter (X)", value: "", icon: Twitter },
  { key: "github", label: "GitHub", value: "", icon: Github },
  { key: "website", label: "Website", value: "", icon: Globe },
];

function buildFieldsFromProfile(profile, email) {
  const social = profile?.socialLinks || profile?.profile?.socialLinks || {};
  const fullNameParts = String(profile?.full_name || "").trim().split(/\s+/).filter(Boolean);
  const fallbackFirstName = fullNameParts[0] || "";
  const fallbackLastName = fullNameParts.slice(1).join(" ");

  return FIELD_TEMPLATE.map((field) => {
    let value = "";
    if (field.key === "profileImage") {
      value = getProfileImageSource(profile);
    } else if (field.key === "email") {
      value = email || profile?.email || "";
    } else if (field.key === "firstName") {
      value = profile?.firstName || profile?.profile?.firstName || fallbackFirstName || "";
    } else if (field.key === "lastName") {
      value = profile?.lastName || profile?.profile?.lastName || fallbackLastName || "";
    } else if (field.key in social) {
      value = social[field.key] || "";
    } else if (field.key in (profile || {})) {
      value = profile[field.key] || "";
    } else if (profile?.profile && field.key in profile.profile) {
      value = profile.profile[field.key] || "";
    }
    return { ...field, value };
  });
}

export default function InfoSection({ title }) {
  const { profile, email, updateProfile, loading } = useProfile();
  const [editMode, setEditMode] = useState(false);
  const [fields, setFields] = useState(() => buildFieldsFromProfile(profile, email));

  useEffect(() => {
    setFields(buildFieldsFromProfile(profile, email));
  }, [profile, email]);

  const handleChange = (index, value) => {
    setFields((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], value };
      return updated;
    });
  };

  const handleImageChange = (index, file) => {
    if (!file || !file.type.startsWith("image/")) return;

    setFields((prev) => {
      const updated = [...prev];
      const previousValue = updated[index]?.value;
      if (typeof previousValue === "string" && previousValue.startsWith("blob:")) {
        URL.revokeObjectURL(previousValue);
      }
      updated[index] = {
        ...updated[index],
        value: URL.createObjectURL(file),
        file,
      };
      return updated;
    });
  };


  const handleSave = async () => {
    try {
      const formData = new FormData();
      const socialLinks = {};

      fields.forEach((field) => {
        if (field.key === "profileImage" && field.file) {
          formData.append("profileImage", field.file);
        } else if (
          ["facebook", "instagram", "linkedin", "twitter", "github", "website"].includes(
            field.key
          )
        ) {
          if (field.value) socialLinks[field.key] = field.value;
        } else if (field.key !== "email" && field.key !== "profileImage") {
          formData.append(field.key, field.value || "");
        }
      });
      formData.append("socialLinks", JSON.stringify(socialLinks));
      await updateProfile(formData);
      setEditMode(false);
      alert("Profile updated successfully");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCancel = () => {
    const imageField = fields.find((f) => f.key === "profileImage");
    if (typeof imageField?.value === "string" && imageField.value.startsWith("blob:")) {
      URL.revokeObjectURL(imageField.value);
    }
    setFields(buildFieldsFromProfile(profile, email));
    setEditMode(false);
  };

  const firstNameValue = fields.find((f) => f.key === "firstName")?.value || "";
  const lastNameValue = fields.find((f) => f.key === "lastName")?.value || "";
  const emailValue = fields.find((f) => f.key === "email")?.value || "";
  const initials = getProfileInitials({
    firstName: firstNameValue,
    lastName: lastNameValue,
    fullName: profile?.full_name || profile?.username,
    email: emailValue,
  });

  return (
    <section className="bg-white rounded-xl p-5 sm:p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-3 pb-3 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">{title}</h2>

        <div className="flex items-center gap-2 shrink-0">
          {!editMode ? (
            <button
              onClick={() => setEditMode(true)}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <Pencil size={16} /> Edit
            </button>
          ) : (
            <>
              <button
                onClick={handleSave}
                disabled={loading}
                className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-green-600 hover:bg-green-50 disabled:opacity-60 transition-colors"
              >
                <Save size={16} />
                {loading ? "Saving..." : "Save"}
              </button>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <X size={16} /> Cancel
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {fields.map((field, idx) => {
          const Icon = field.icon;

          return (
            <div
              key={field.key}
              className={field.type === "image" ? "md:col-span-2" : ""}
            >
              <label className="block text-xs sm:text-sm font-medium text-gray-600 mb-1.5">
                {field.label}
              </label>

              {field.type === "image" ? (
                <div className="flex items-center gap-4 pt-0.5">
                  <ProfileAvatar
                    src={field.value}
                    alt={`${firstNameValue} ${lastNameValue}`.trim() || "Admin profile"}
                    initials={initials}
                    size="md"
                    className="border border-[#FAECE0]"
                  />
                  {editMode && (
                    <label className="text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer">
                      Change Photo
                      <input
                        type="file"
                        hidden
                        accept="image/*"
                        onChange={(e) =>
                          handleImageChange(idx, e.target.files[0])
                        }
                      />
                    </label>
                  )}
                </div>
              ) : (
                <div className="relative">
                  {Icon && (
                    <Icon
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                  )}
                  <input
                    type="text"
                    value={field.value}
                    readOnly={!editMode || field.key === "email"}
                    onChange={(e) =>
                      handleChange(idx, e.target.value)
                    }
                    className={`h-10 w-full rounded-md border border-gray-200 px-3 py-2 text-sm transition-colors ${
                      Icon ? "pl-9" : ""
                    } ${
                      editMode && field.key !== "email"
                        ? "bg-white text-gray-900 focus:outline-none focus:border-[#7E3540]/60"
                        : "bg-gray-50 text-gray-700"
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
