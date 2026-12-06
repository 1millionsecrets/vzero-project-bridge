import { Loader2, Lock, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  CATEGORIES,
  OWNER_NAME_MAX,
  PLATFORMS,
  SOCIAL_URL_MAX,
  TEASER_MAX,
  TIERS,
  formatCapsuleId,
  normalizeSocialUrl,
  type Capsule,
  type Category,
  type Platform,
  type Tier,
} from "@/lib/capsules";
import { sealCapsule } from "@/lib/capsules.functions";
import { cn } from "@/lib/utils";
import { PlatformIcon } from "./social-icons";

const fieldClass =
  "w-full rounded-xl border border-border bg-background/50 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
const SOCIAL_PLATFORMS: Platform[] = ["instagram", "tiktok", "facebook"];
const TIER_ORDER: Tier[] = ["standard", "vip", "cosmic"];

export function SealModal({
  nextNumber,
  initialTier,
  onClose,
  onSealed,
}: {
  nextNumber: number;
  initialTier: Tier;
  onClose: () => void;
  onSealed: (capsule: Capsule) => void;
}) {
  const ids = useId();
  const [ownerName, setOwnerName] = useState("");
  const [tier, setTier] = useState<Tier>(initialTier);
  const [category, setCategory] = useState<Category>("secret");
  const [socials, setSocials] = useState<Record<Platform, string>>({
    instagram: "",
    tiktok: "",
    facebook: "",
  });
  const [teaser, setTeaser] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const seal = useServerFn(sealCapsule);
  const firstField = useRef<HTMLInputElement>(null);

  const maxChars = TIERS[tier].maxChars;
  const vip = tier === "vip";
  const cosmic = tier === "cosmic";
  const normalized: Record<Platform, string | null> = {
    instagram: normalizeSocialUrl("instagram", socials.instagram),
    tiktok: normalizeSocialUrl("tiktok", socials.tiktok),
    facebook: normalizeSocialUrl("facebook", socials.facebook),
  };
  const invalid = (p: Platform) => socials[p].trim().length > 0 && normalized[p] == null;
  const socialsValid = !SOCIAL_PLATFORMS.some(invalid);
  const tooLong = message.length > maxChars;
  const canSubmit =
    ownerName.trim().length > 0 &&
    socialsValid &&
    teaser.trim().length > 0 &&
    message.trim().length > 0 &&
    !tooLong &&
    !submitting;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = {
      bodyOverflow: document.body.style.overflow,
      bodyPointerEvents: document.body.style.pointerEvents,
      rootOverflow: document.documentElement.style.overflow,
      rootPointerEvents: document.documentElement.style.pointerEvents,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    };

    document.body.style.overflow = "hidden";
    document.body.style.pointerEvents = "auto";
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.pointerEvents = "auto";
    firstField.current?.focus();

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      document.body.style.overflow = previous.bodyOverflow;
      document.body.style.pointerEvents = previous.bodyPointerEvents;
      document.documentElement.style.overflow = previous.rootOverflow;
      document.documentElement.style.pointerEvents = previous.rootPointerEvents;
      window.scrollTo(previous.scrollX, previous.scrollY);
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const data = await seal({
        data: {
          ownerName: ownerName.trim(),
          tier,
          category,
          tiktokUrl: normalized.tiktok ?? "",
          instagramUrl: normalized.instagram ?? "",
          facebookUrl: normalized.facebook ?? "",
          teaser,
          message,
        },
      });
      if (data.error !== undefined) throw new Error(data.error);
      onSealed(data.capsule);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seal your secret");
      setSubmitting(false);
    }
  };

  const socialInput = (p: Platform) => (
    <div key={p} className="flex flex-col gap-1.5">
      <label
        htmlFor={`${ids}-${p}`}
        className="text-xs font-semibold tracking-wide text-muted-foreground"
      >
        {`${PLATFORMS[p].label} (Optional)`}
      </label>
      <div className="relative">
        <PlatformIcon
          platform={p}
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground"
        />
        <input
          id={`${ids}-${p}`}
          type="url"
          inputMode="url"
          value={socials[p]}
          onChange={(e) => setSocials((prev) => ({ ...prev, [p]: e.target.value }))}
          placeholder="Paste link if you want, or leave empty"
          autoComplete="off"
          maxLength={SOCIAL_URL_MAX}
          aria-invalid={invalid(p)}
          aria-describedby={invalid(p) ? `${ids}-${p}-error` : undefined}
          className={cn(fieldClass, "h-11 pl-10", invalid(p) && "border-destructive/60")}
        />
      </div>
      {invalid(p) && (
        <p id={`${ids}-${p}-error`} className="text-xs text-destructive">
          {`Use a ${PLATFORMS[p].label} link, like ${PLATFORMS[p].example}`}
        </p>
      )}
    </div>
  );

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-background/60 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ids}-title`}
        className="glass relative flex max-h-[92dvh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-t-3xl duration-300 fade-in slide-in-from-bottom-10 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 pt-5 pb-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[10px] tracking-[0.3em] text-primary uppercase">
              {`Claiming ${formatCapsuleId(nextNumber)}`}
            </span>
            <h2 id={`${ids}-title`} className="font-sans text-xl font-bold text-foreground">
              Seal a Secret
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-5 overflow-y-auto px-5 py-5">
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${ids}-owner`}
              className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Capsule owner name
            </label>
            <input
              ref={firstField}
              id={`${ids}-owner`}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value.slice(0, OWNER_NAME_MAX))}
              placeholder="Faheem"
              autoComplete="name"
              maxLength={OWNER_NAME_MAX}
              required
              className={cn(fieldClass, "h-11")}
            />
            <p className="-mt-1 text-xs leading-relaxed text-muted-foreground">
              This name will be shown as owner of this capsule
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Capsule tier
            </legend>
            <div role="radiogroup" className="grid grid-cols-3 items-stretch gap-2">
              {TIER_ORDER.map((t) => {
                const active = tier === t;
                const isVip = t === "vip";
                const isCosmic = t === "cosmic";
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTier(t)}
                    className={cn(
                      "relative flex flex-col items-start gap-1 rounded-2xl border p-2.5 text-left transition sm:p-3",
                      active &&
                        !isVip &&
                        !isCosmic &&
                        "border-primary bg-primary/15 shadow-[0_0_24px_-6px_var(--primary)]",
                      active &&
                        isVip &&
                        "border-gold bg-gold/15 shadow-[0_0_24px_-6px_var(--gold)]",
                      isCosmic &&
                        "border-diamond/70 bg-diamond/10 shadow-[0_0_30px_-5px_var(--diamond)] sm:-translate-y-2 sm:scale-[1.04]",
                      !active &&
                        !isCosmic &&
                        "border-border bg-background/30 hover:border-foreground/30",
                    )}
                  >
                    {isVip && (
                      <span className="mb-1 font-mono text-[8px] font-bold tracking-[0.12em] text-gold uppercase sm:text-[9px]">
                        Most Popular
                      </span>
                    )}
                    {isCosmic && (
                      <>
                        <span className="mb-1 font-mono text-[7px] font-bold tracking-[0.08em] text-diamond uppercase sm:text-[9px]">
                          NEW LAUNCH - KING OF GALAXY
                        </span>
                        <span className="rounded-full border border-diamond/50 bg-diamond/15 px-1.5 py-0.5 font-mono text-[7px] font-bold tracking-[0.08em] text-diamond uppercase sm:text-[8px]">
                          LAUNCHING · MOST PREMIUM
                        </span>
                      </>
                    )}
                    <span
                      className={cn(
                        "mt-auto flex items-center gap-1.5 text-[11px] font-bold sm:text-sm",
                        isCosmic ? "text-diamond" : isVip ? "text-gold" : "text-primary",
                      )}
                    >
                      <span
                        className={cn(
                          "size-2.5 shrink-0 rounded-full",
                          isCosmic ? "bg-diamond" : isVip ? "bg-gold" : "bg-primary",
                        )}
                        aria-hidden="true"
                      />
                      {`${TIERS[t].label} ($${TIERS[t].price})`}
                    </span>
                    <span className="text-[10px] leading-relaxed text-muted-foreground sm:text-xs">
                      {isCosmic
                        ? `${TIERS[t].maxChars.toLocaleString("en-US")} chars · Crystal capsule · High orbit`
                        : isVip
                          ? `${TIERS[t].maxChars.toLocaleString("en-US")} chars · Gold capsule · Core orbit`
                          : `${TIERS[t].maxChars} chars (~${TIERS[t].words} words) · Cyan capsule`}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${ids}-category`}
              className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Category
            </label>
            <select
              id={`${ids}-category`}
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className={cn(fieldClass, "h-11")}
            >
              {(Object.keys(CATEGORIES) as Category[]).map((c) => (
                <option key={c} value={c} className="bg-background">
                  {CATEGORIES[c].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-3">
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Social profile links (Optional)
            </span>
            <div className="grid gap-3 sm:grid-cols-3">{SOCIAL_PLATFORMS.map(socialInput)}</div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor={`${ids}-teaser`}
                className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
              >
                Public teaser title
              </label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{`${teaser.length}/${TEASER_MAX}`}</span>
            </div>
            <input
              id={`${ids}-teaser`}
              value={teaser}
              onChange={(e) => setTeaser(e.target.value.slice(0, TEASER_MAX))}
              placeholder="Visible in space right now"
              maxLength={TEASER_MAX}
              required
              className={cn(fieldClass, "h-11")}
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 text-sm font-medium text-foreground">
            <Lock className="size-4 shrink-0 text-primary" aria-hidden="true" />
            Global Unlock Date: January 1, 2035
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor={`${ids}-message`}
                className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
              >
                Secret message
              </label>
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  tooLong ? "font-bold text-destructive" : "text-muted-foreground",
                )}
                aria-live="polite"
              >
                {`${message.length.toLocaleString("en-US")} / ${maxChars.toLocaleString("en-US")}`}
              </span>
            </div>
            <textarea
              id={`${ids}-message`}
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, TIERS.cosmic.maxChars))}
              rows={cosmic ? 8 : vip ? 7 : 4}
              placeholder="Encrypted until the whole vault opens."
              required
              aria-invalid={tooLong}
              className={cn(fieldClass, "resize-none py-3 leading-relaxed")}
            />
            {tooLong && (
              <p className="text-xs text-destructive">{`${TIERS[tier].label} capsules hold ${maxChars} characters.`}</p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className={cn(
              "flex h-12 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-bold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-40",
              cosmic
                ? "bg-diamond text-diamond-foreground shadow-[0_0_34px_-3px_var(--diamond)]"
                : vip
                  ? "bg-gold text-gold-foreground shadow-[0_0_30px_-4px_var(--gold)]"
                  : "bg-primary text-primary-foreground shadow-[0_0_30px_-4px_var(--primary)]",
            )}
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {submitting
              ? "Launching…"
              : `Seal & Launch ${TIERS[tier].label} — $${TIERS[tier].price}`}
          </button>
          <p className="-mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            All capsule purchases are final and non-refundable.
          </p>
        </form>
      </section>
    </div>
  );
}
