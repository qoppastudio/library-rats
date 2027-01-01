import { useQuery } from "@tanstack/react-query";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarUrlQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function UserAvatar({
  name,
  path,
  className,
}: {
  name: string;
  path: string | null | undefined;
  className?: string;
}) {
  const { data: url } = useQuery({ ...avatarUrlQuery(path ?? ""), enabled: Boolean(path) });
  return (
    <Avatar className={cn("size-9 shrink-0", className)}>
      {url ? <AvatarImage src={url} alt="" className="object-cover" /> : null}
      <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
