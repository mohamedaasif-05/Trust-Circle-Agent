import { useState } from "react";
import { Camera, Loader2, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MemberAvatar from "@/components/members/MemberAvatar";
import Panel from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const RELATIONSHIP_OPTIONS = [
  ["father", "Father"],
  ["mother", "Mother"],
  ["brother", "Brother"],
  ["sister", "Sister"],
  ["husband", "Husband"],
  ["wife", "Wife"],
  ["son", "Son"],
  ["daughter", "Daughter"],
  ["grandfather", "Grandfather"],
  ["grandmother", "Grandmother"],
  ["other", "Other"],
];

const GENDER_OPTIONS = [
  ["", "Not specified"],
  ["male", "Male"],
  ["female", "Female"],
  ["other", "Other"],
  ["prefer_not_to_say", "Prefer not to say"],
];

const COUNTRY_CODES = ["+91", "+1", "+44", "+61", "+65", "+81", "+49", "+33", "+92", "+880", "+977", "+94", "+971"];

const fieldClass =
  "h-10 w-full rounded-[10px] border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

const emptyMember = {
  full_name: "",
  profile_photo: "",
  date_of_birth: "",
  gender: "",
  relationship: "",
  country_code: "+91",
  phone_number: "",
  email: "",
  address: "",
  emergency_contact: "",
  personal_note: "",
};

export default function MemberForm({
  initial,
  groups = [],
  defaultGroupId = "",
  mode = "create",
  busy = false,
  serverError = "",
  onSubmit,
}) {
  const [values, setValues] = useState(() => {
    // Only text values are taken from the record, so a null field never makes an input uncontrolled.
    const merged = { ...emptyMember };
    Object.keys(emptyMember).forEach((key) => {
      if (typeof initial?.[key] === "string") merged[key] = initial[key];
    });
    return merged;
  });
  const [groupId, setGroupId] = useState(defaultGroupId || groups[0]?.id || "");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file for the profile photo.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Profile photos must be 2 MB or smaller.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const result = await base44.integrations.Core.UploadPrivateFile({ file });
      setValues((prev) => ({ ...prev, profile_photo: result.file_uri }));
    } catch {
      setError("The photo could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    setError("");

    if (!groupId) {
      setError("Choose the family circle this member belongs to.");
      return;
    }
    if (values.full_name.trim().length < 2) {
      setError("Enter the member's full name.");
      return;
    }
    if (!values.relationship) {
      setError("Choose how this person is related to you.");
      return;
    }
    if (!/^\+\d{1,4}$/.test(values.country_code.trim())) {
      setError("Use a country code like +91.");
      return;
    }
    const digits = values.phone_number.replace(/[^\d]/g, "");
    if (digits.length < 6 || digits.length > 15) {
      setError("Enter a valid phone number (6 to 15 digits).");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    onSubmit({ group_id: groupId, ...values, full_name: values.full_name.trim(), email: values.email.trim() });
  };

  // A rejected request can arrive as a raw validation payload — show one readable line instead.
  const readError = (raw) => {
    if (!raw) return "";
    if (raw.trim().startsWith("[") || raw.includes('"code"')) {
      try {
        const first = JSON.parse(raw)?.[0];
        return first?.message || "Please check the details and try again.";
      } catch {
        return "Please check the details and try again.";
      }
    }
    return raw;
  };

  const message = error || readError(serverError);

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "create" && groups.length > 1 && (
        <Panel title="Family circle" description="Members are private to the circle you choose.">
          <Label htmlFor="member-group">Circle</Label>
          <select
            id="member-group"
            className={`${fieldClass} mt-1.5`}
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
          >
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.group_name}
              </option>
            ))}
          </select>
        </Panel>
      )}

      <Panel title="Personal information" description="How this person appears in your circle.">
        <div className="flex items-center gap-4">
          <MemberAvatar uri={values.profile_photo} name={values.full_name || "Member"} className="h-16 w-16" />
          <div>
            <label
              htmlFor="member-photo"
              className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-input bg-card px-3 py-2 text-xs font-medium text-secondary-foreground transition-colors hover:bg-muted"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              Upload photo
            </label>
            <input id="member-photo" type="file" accept="image/*" className="hidden" onChange={upload} />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Optional · stored privately
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="member-name">Full name *</Label>
            <Input id="member-name" value={values.full_name} onChange={set("full_name")} maxLength={80} placeholder="John Sharma" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-relationship">Relationship to you *</Label>
            <select
              id="member-relationship"
              className={fieldClass}
              value={values.relationship}
              onChange={set("relationship")}
            >
              <option value="">Select relationship</option>
              {RELATIONSHIP_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-dob">Date of birth</Label>
            <Input id="member-dob" type="date" value={values.date_of_birth} onChange={set("date_of_birth")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-gender">Gender</Label>
            <select id="member-gender" className={fieldClass} value={values.gender} onChange={set("gender")}>
              {GENDER_OPTIONS.map(([value, label]) => (
                <option key={value || "none"} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Panel>

      <Panel title="Contact information" description="Used to reach this person and to link their account.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="member-code">Country code *</Label>
            <select id="member-code" className={fieldClass} value={values.country_code} onChange={set("country_code")}>
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-phone">Phone number *</Label>
            <Input
              id="member-phone"
              inputMode="tel"
              value={values.phone_number}
              onChange={set("phone_number")}
              placeholder="98765 43210"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="member-email">Email address *</Label>
            <Input
              id="member-email"
              type="email"
              value={values.email}
              onChange={set("email")}
              placeholder="john@example.com"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="member-address">Address</Label>
            <Textarea id="member-address" rows={2} maxLength={300} value={values.address} onChange={set("address")} />
          </div>
        </div>
      </Panel>

      <Panel title="Additional information" description="Optional context that helps in an emergency.">
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="member-emergency">Emergency contact</Label>
            <Input
              id="member-emergency"
              maxLength={120}
              value={values.emergency_contact}
              onChange={set("emergency_contact")}
              placeholder="Name and phone number"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-note">Personal note</Label>
            <Textarea
              id="member-note"
              rows={3}
              maxLength={500}
              value={values.personal_note}
              onChange={set("personal_note")}
              placeholder="Anything your family should know"
            />
          </div>
        </div>
      </Panel>

      {message && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-destructive">
          {message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="submit" className="gap-2 sm:w-auto" disabled={busy || uploading}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Member
        </Button>
      </div>
    </form>
  );
}