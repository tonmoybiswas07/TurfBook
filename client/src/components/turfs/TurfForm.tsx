"use client";

import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/auth/FormField";
import { useAuth } from "@/components/auth/AuthProvider";
import { TextareaField } from "@/components/ui/Fields";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
  LoaderIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  buildTurfPayload,
  createEmptyTurfFormValues,
  mapTurfApiErrors,
  turfToFormValues,
  validateTurfForm,
  type TurfFormValues,
} from "@/lib/turfForm";
import {
  createTurf,
  isSessionEndingError,
  MAX_TURF_AMENITIES,
  MAX_TURF_DESCRIPTION_LENGTH,
  MAX_TURF_IMAGES,
  MAX_TURF_NAME_LENGTH,
  MAX_TURF_PRICE,
  SPORTS,
  SPORT_LABELS,
  updateTurf,
  type Sport,
  type Turf,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type FormRole = Extract<UserRole, "owner" | "admin">;

interface TurfFormProps {
  mode: "create" | "edit";
  role: FormRole;
  /** Required in edit mode. */
  turfId?: string;
  /** Existing turf in edit mode (converted to editable strings). */
  initialTurf?: Turf;
}

interface FormSectionProps {
  step: number;
  title: string;
  description: string;
  children: ReactNode;
}

function FormSection({ step, title, description, children }: FormSectionProps) {
  return (
    <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-7">
      <div className="flex items-start gap-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-pitch-400/15 font-mono text-sm font-semibold text-pitch-300">
          {step}
        </span>
        <div>
          <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
            {title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-mist-400">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-6 space-y-5">{children}</div>
    </section>
  );
}

/**
 * Create/edit turf form. Deliberately does not send an owner field — the API
 * always assigns the signed-in owner and rejects any client-supplied ownerId.
 */
export function TurfForm({ mode, role, turfId, initialTurf }: TurfFormProps) {
  const router = useRouter();
  const { clearSession } = useAuth();
  const basePath = `/dashboard/${role}/turfs`;
  const sportsErrorId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [values, setValues] = useState<TurfFormValues>(() =>
    initialTurf ? turfToFormValues(initialTurf) : createEmptyTurfFormValues(),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = mode === "edit";

  function clearFieldError(key: string) {
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function updateField<K extends keyof TurfFormValues>(
    key: K,
    value: TurfFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    clearFieldError(key);
    setFormError(null);
  }

  function toggleSport(sport: Sport) {
    setValues((current) => {
      const selected = current.sports.includes(sport);
      return {
        ...current,
        sports: selected
          ? current.sports.filter((item) => item !== sport)
          : [...current.sports, sport],
      };
    });
    clearFieldError("sports");
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const validationErrors = validateTurfForm(values);
    setErrors(validationErrors);

    const errorCount = Object.keys(validationErrors).length;
    if (errorCount > 0) {
      setFormError(
        errorCount === 1
          ? "Please fix the highlighted field before saving."
          : `Please fix the ${errorCount} highlighted fields before saving.`,
      );
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    if (isEdit && !turfId) {
      setFormError("Missing turf ID. Go back to the listings and try again.");
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const payload = buildTurfPayload(values);
      if (isEdit && turfId) {
        await updateTurf(turfId, payload);
      } else {
        await createTurf(payload);
      }
      const notice = isEdit ? "updated" : "created";
      router.push(`${basePath}?notice=${notice}`);
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        // Session expired or account blocked: RequireAuth will redirect.
        clearSession();
        return;
      }

      if (caught instanceof ApiError) {
        if (caught.errors.length > 0) {
          setErrors(mapTurfApiErrors(caught.errors));
        }
        setFormError(
          caught.status === 404
            ? "This turf no longer exists. It may have been deleted in another tab."
            : caught.message || "Couldn't save the turf. Please try again.",
        );
      } else {
        setFormError(
          "Couldn't save the turf. Please check your connection and try again.",
        );
      }
      requestAnimationFrame(() => summaryRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Link
        href={basePath}
        className="inline-flex items-center gap-2 rounded-full py-1 text-sm font-medium text-mist-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
      >
        <ArrowLeftIcon className="size-4" />
        Back to listings
      </Link>

      <header className="mt-4">
        <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
          <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
          Stage 3 · {isEdit ? "Edit listing" : "New listing"}
        </p>
        <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
          {isEdit ? "Edit turf" : "Add a new turf"}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
          {isEdit
            ? "Update your venue's details, pricing, hours and visibility. Changes appear in the public directory right away when the turf is active."
            : "Tell players where your venue is, what sports it hosts and when it's open. It goes live in the public directory as soon as you save an active listing."}
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
        {formError ? (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3.5 text-sm text-red-100 outline-none"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-red-300" />
            <p>{formError}</p>
          </div>
        ) : null}

        <FormSection
          step={1}
          title="The basics"
          description="Give your turf a clear name and a short description players will recognise."
        >
          <FormField
            label="Turf name"
            name="name"
            type="text"
            placeholder="e.g. Greenfield Sports Arena"
            maxLength={MAX_TURF_NAME_LENGTH}
            value={values.name}
            error={errors.name}
            hint={`Between 2 and ${MAX_TURF_NAME_LENGTH} characters.`}
            onChange={(event) => updateField("name", event.target.value)}
          />

          <TextareaField
            label="Description (optional)"
            name="description"
            rows={4}
            maxLength={MAX_TURF_DESCRIPTION_LENGTH}
            placeholder="Surface, lighting, parking, changing rooms — what should players know?"
            value={values.description}
            error={errors.description}
            hint={`Up to ${MAX_TURF_DESCRIPTION_LENGTH} characters.`}
            onChange={(event) => updateField("description", event.target.value)}
          />
        </FormSection>

        <FormSection
          step={2}
          title="Location"
          description="Where players can find you. City is also used by the directory's city filter."
        >
          <FormField
            label="Address line"
            name="addressLine"
            type="text"
            placeholder="Street, area or landmark"
            maxLength={200}
            autoComplete="street-address"
            value={values.addressLine}
            error={errors.addressLine}
            onChange={(event) => updateField("addressLine", event.target.value)}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="City"
              name="city"
              type="text"
              placeholder="e.g. Pune"
              maxLength={80}
              autoComplete="address-level2"
              value={values.city}
              error={errors.city}
              onChange={(event) => updateField("city", event.target.value)}
            />
            <FormField
              label="State (optional)"
              name="state"
              type="text"
              placeholder="e.g. Maharashtra"
              maxLength={80}
              autoComplete="address-level1"
              value={values.state}
              error={errors.state}
              onChange={(event) => updateField("state", event.target.value)}
            />
            <FormField
              label="Pincode (optional)"
              name="pincode"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 411001"
              maxLength={12}
              autoComplete="postal-code"
              value={values.pincode}
              error={errors.pincode}
              onChange={(event) => updateField("pincode", event.target.value)}
            />
          </div>
        </FormSection>

        <FormSection
          step={3}
          title="Sports, price & hours"
          description="Pick every sport your venue supports, then set the hourly rate and daily opening hours."
        >
          <fieldset
            aria-describedby={errors.sports ? sportsErrorId : undefined}
          >
            <legend className="text-sm font-medium text-mist-100">Sports</legend>
            <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
              Select at least one sport. Players can discover your turf through
              each sport you pick.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SPORTS.map((sport) => {
                const checked = values.sports.includes(sport);
                return (
                  <label key={sport} className="relative">
                    <input
                      type="checkbox"
                      name="sports"
                      value={sport}
                      checked={checked}
                      onChange={() => toggleSport(sport)}
                      className="peer sr-only"
                    />
                    <span
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition select-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pitch-400 ${
                        checked
                          ? "border-pitch-400/60 bg-pitch-400/15 text-pitch-100"
                          : "border-white/10 bg-navy-950/60 text-mist-200 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {checked ? (
                        <CheckIcon className="size-3.5 text-pitch-300" />
                      ) : null}
                      {SPORT_LABELS[sport]}
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.sports ? (
              <p
                id={sportsErrorId}
                role="alert"
                className="mt-2 text-xs font-medium text-red-300"
              >
                {errors.sports}
              </p>
            ) : null}
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-3">
            <FormField
              label="Price per hour (₹)"
              name="pricePerHour"
              type="text"
              inputMode="decimal"
              placeholder="e.g. 1200"
              value={values.pricePerHour}
              error={errors.pricePerHour}
              hint={`From 0 to ${MAX_TURF_PRICE.toLocaleString("en-IN")} per hour.`}
              onChange={(event) =>
                updateField("pricePerHour", event.target.value)
              }
            />
            <FormField
              label="Opens at"
              name="openTime"
              type="time"
              value={values.openTime}
              error={errors.openTime}
              onChange={(event) => updateField("openTime", event.target.value)}
            />
            <FormField
              label="Closes at"
              name="closeTime"
              type="time"
              value={values.closeTime}
              error={errors.closeTime}
              onChange={(event) => updateField("closeTime", event.target.value)}
            />
          </div>
          <p className="text-xs leading-relaxed text-mist-400">
            Hours use the 24-hour clock and apply every day. Closing time must
            be after opening time.
          </p>
        </FormSection>

        <FormSection
          step={4}
          title="Amenities & photos"
          description="List what players get on site and add photos of the venue. Photos are optional."
        >
          <TextareaField
            label="Amenities"
            name="amenities"
            rows={4}
            placeholder={"Floodlights\nParking\nChanging rooms"}
            value={values.amenities}
            error={errors.amenities}
            hint={`One per line. Up to ${MAX_TURF_AMENITIES} amenities.`}
            onChange={(event) => updateField("amenities", event.target.value)}
          />

          <TextareaField
            label="Photo URLs (optional)"
            name="images"
            rows={4}
            placeholder={"https://example.com/turf-photo-1.jpg\nhttps://example.com/turf-photo-2.jpg"}
            value={values.images}
            error={errors.images}
            hint={`One full https:// image URL per line, up to ${MAX_TURF_IMAGES}. Leave empty to show the TurfBook placeholder.`}
            onChange={(event) => updateField("images", event.target.value)}
          />
        </FormSection>

        <FormSection
          step={5}
          title="Visibility"
          description="Decide whether players can see this turf in the public directory."
        >
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-navy-950/50 p-4 transition hover:border-white/20">
            <input
              type="checkbox"
              name="isActive"
              checked={values.isActive}
              onChange={(event) =>
                updateField("isActive", event.target.checked)
              }
              className="mt-0.5 size-4 shrink-0 accent-pitch-500"
            />
            <span>
              <span className="block text-sm font-semibold text-white">
                {values.isActive
                  ? "Active — visible to the public"
                  : "Inactive — hidden from the public"}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-mist-400">
                {values.isActive
                  ? "Players can find this turf in the directory and open its details page."
                  : "Only you (and admins) can see this listing in management. It will not appear in the public directory or on a public details page."}
              </span>
            </span>
          </label>
        </FormSection>

        <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-mist-400">
            Your changes are saved securely against your account — the owner is
            always taken from your login session.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <Link
              href={basePath}
              onClick={(event) => {
                if (submitting) event.preventDefault();
              }}
              aria-disabled={submitting || undefined}
              className={`${SECONDARY_BUTTON} w-full sm:w-auto ${submitting ? "pointer-events-none opacity-50" : ""}`}
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className={`${PRIMARY_BUTTON} w-full sm:w-auto`}
            >
              {submitting ? (
                <>
                  <LoaderIcon className="size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <CheckIcon className="size-4" />
                  {isEdit ? "Save changes" : "Create turf"}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
