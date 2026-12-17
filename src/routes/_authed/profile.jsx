import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Camera, Loader2, LogOut, Mail, Save, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getSession, saveProfile } from "@/lib/fns/account";
import { listGroups } from "@/lib/fns/groups";
import { formatDate, initials } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Image } from "@/components/ui/image";

export const Route = createFileRoute("/_authed/profile")({
  head: () => ({ meta: [{ title: "Profile · TrustCircle" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const queryClient = useQueryClient();
  const fetchSession = useServerFn(getSession);
  const save = useServerFn(saveProfile);
  const fetchGroups = useServerFn(listGroups);
  const { logout } = useAuth();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["session"],
    queryFn: () => fetchSession(),
    staleTime: 5 * 60 * 1000,
  });
  const { data: groupData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => fetchGroups(),
    staleTime: 5 * 60 * 1000,
  });

  const [fullName, setFullName] = useState("");
  const [image, setImage] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [notifyInApp, setNotifyInApp] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!data?.profile) return;
    setFullName(data.profile.full_name || "");
    setImage(data.profile.profile_image || "");
    setImagePreview(data.profile.profile_image_url || "");
    setNotifyInApp(data.profile.notify_in_app !== false);
    setNotifyEmail(data.profile.notify_email !== false);
  }, [data?.profile]);

  const saveMutation = useMutation({
    mutationFn: (payload) => save({ data: payload }),
    onSuccess: () => {
      toast.success("Profile saved");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (err) => setError(err?.message || "Could not save your profile."),
  });

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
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
      setImage(result.file_uri);
      const signed = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: result.file_uri,
        expires_in: 3600,
      });
      setImagePreview(signed.signed_url);
    } catch {
      setError("The photo could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  if (isLoading) return <Skeleton className="h-[520px] rounded-xl" />;

  const groups = groupData?.groups ?? [];

  return (
    <PageTransition>
      <PageHeader
        title="Profile"
        description="Your name, photo and how your circle reaches you."
        action={
          <Button variant="outline" className="gap-2" onClick={() => logout()}>
            <LogOut className="h-4 w-4" /> Log out
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <Panel title="Profile" description="This is the name your circle sees on requests.">
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setError("");
                if (fullName.trim().length < 2) {
                  setError("Your name needs at least 2 characters.");
                  return;
                }
                saveMutation.mutate({
                  full_name: fullName.trim(),
                  profile_image: image,
                  notify_email: notifyEmail,
                  notify_in_app: notifyInApp,
                });
              }}
            >
              <div className="flex items-center gap-4">
                {imagePreview ? (
                  <Image
                    src={imagePreview}
                    alt={fullName}
                    className="h-16 w-16 rounded-2xl object-cover"
                    fittingType="fill"
                  />
                ) : (
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary font-heading text-lg font-semibold text-primary-foreground">
                    {initials(fullName || data?.user?.email)}
                  </span>
                )}
                <div>
                  <label
                    htmlFor="profile-photo"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-input bg-card px-3 py-2 text-xs font-medium text-secondary-foreground transition-colors hover:bg-muted"
                  >
                    {uploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    Upload photo
                  </label>
                  <input
                    id="profile-photo"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={uploadPhoto}
                  />
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Optional · stored privately</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Email</Label>
                <div className="flex items-center gap-2 rounded-[10px] border border-border bg-muted px-3 py-2.5 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" /> {data?.user?.email}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Your email identifies your account and cannot be changed here.
                </p>
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">In-app notifications</p>
                    <p className="text-xs text-muted-foreground">
                      Show requests and responses in your notification center.
                    </p>
                  </div>
                  <Switch checked={notifyInApp} onCheckedChange={setNotifyInApp} />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Email summaries</p>
                    <p className="text-xs text-muted-foreground">
                      Keep email notices for time-sensitive requests.
                    </p>
                  </div>
                  <Switch checked={notifyEmail} onCheckedChange={setNotifyEmail} />
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button type="submit" className="gap-2" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save changes
              </Button>
            </form>
          </Panel>

          <Panel title="Family membership overview">
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You are not in a circle yet.{" "}
                <Link to="/circles" className="font-medium text-primary hover:underline">
                  Create one
                </Link>
                .
              </p>
            ) : (
              <div className="space-y-2">
                {groups.map((group) => (
                  <div
                    key={group.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{group.group_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {group.member_count} member{group.member_count === 1 ? "" : "s"}
                      </p>
                    </div>
                    <StatusPill status={group.my_role} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Account information">
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" /> Email
                </dt>
                <dd className="truncate">{data?.user?.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" /> Member since
                </dt>
                <dd>{formatDate(data?.user?.created_date)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> Circles
                </dt>
                <dd>{data?.group_count ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" /> App role
                </dt>
                <dd className="capitalize">{data?.user?.role}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Security settings">
            <p className="text-sm text-muted-foreground">
              Session security, privacy and account deletion live on their own page.
            </p>
            <Button asChild variant="secondary" className="mt-3 gap-2">
              <Link to="/security-settings">
                <ShieldCheck className="h-4 w-4" /> Open security settings
              </Link>
            </Button>
          </Panel>
        </div>
      </div>
    </PageTransition>
  );
}