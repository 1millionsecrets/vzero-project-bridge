import { PLATFORMS, type Platform } from "@/lib/capsules";
import { WEBSITE_SOCIAL_URLS } from "@/lib/website-socials";
import { cn } from "@/lib/utils";
import { PlatformIcon } from "./social-icons";

const ORDER: Platform[] = ["instagram", "tiktok", "facebook"];

export function WebsiteSocialLinks({ className }: { className?: string }) {
  const links = ORDER.flatMap((platform) => {
    const url = WEBSITE_SOCIAL_URLS[platform];
    return url ? [{ platform, url, label: PLATFORMS[platform].label }] : [];
  });
  if (links.length === 0) return null;

  return (
    <nav
      aria-label="1MILLIONSECRETS social links"
      className={cn("flex items-center gap-2", className)}
    >
      {links.map(({ platform, url, label }) => (
        <a
          key={platform}
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`${label} (opens in new tab)`}
          className="glass flex size-9 items-center justify-center rounded-full text-muted-foreground transition hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
        >
          <PlatformIcon platform={platform} className="size-4" />
        </a>
      ))}
    </nav>
  );
}
