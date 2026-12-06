import { createFileRoute } from "@tanstack/react-router";
import { SecretsApp } from "@/components/secrets-app";

const TITLE = "1MILLIONSECRETS — 1,000,000 secrets in orbit until 2035";
const DESC =
  "Seal your secret, confession, or prediction in deep space. Every capsule stays encrypted until the whole vault opens on January 1, 2035.";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { secret?: string } => {
    const raw = search["secret"];
    const v = raw == null ? undefined : String(raw);
    return v ? { secret: v } : {};
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { secret } = Route.useSearch();
  const initialSecretId = secret && /^\d{1,7}$/.test(secret) ? Number(secret) : null;
  return <SecretsApp initialSecretId={initialSecretId} />;
}
