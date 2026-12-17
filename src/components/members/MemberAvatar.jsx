import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

// Member photos live in private storage, so the card shows initials until the
// short-lived signed link for that one file is ready.
export default function MemberAvatar({ uri, name, className }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    let live = true;
    setUrl("");
    if (!uri) return undefined;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 3600 })
      .then((res) => {
        if (live) setUrl(res.signed_url);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [uri]);

  if (url) {
    return (
      <Image
        src={url}
        alt={name}
        className={cn("shrink-0 rounded-2xl object-cover", className)}
        fittingType="fill"
      />
    );
  }

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-2xl bg-secondary font-heading text-sm font-semibold text-secondary-foreground",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}