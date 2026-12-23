"use client";

import { useId, useState, type FormEvent } from "react";
import { FormField } from "@/components/auth/FormField";
import { SelectField } from "@/components/ui/Fields";
import { RefreshIcon, SearchIcon, SlidersIcon } from "@/components/ui/Icons";
import {
  SPORTS,
  SPORT_LABELS,
  TURF_SORT_LABELS,
  TURF_SORT_OPTIONS,
  TURF_STATUS_FILTERS,
  TURF_STATUS_LABELS,
  countActiveFilters,
  createDefaultFilters,
  isDefaultFilters,
  isSport,
  isTurfSort,
  isTurfStatusFilter,
  validateFilterPrices,
  type Sport,
  type TurfFiltersState,
  type TurfSort,
  type TurfStatusFilter,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

interface TurfFiltersProps {
  /** Applied filters parsed from the URL. */
  values: TurfFiltersState;
  /** Called when the draft passes validation and should be applied. */
  onApply: (next: TurfFiltersState) => void;
  /** Called by the Reset button to clear every filter. */
  onReset: () => void;
  /** Management mode adds an active/hidden status dropdown. */
  includeStatus?: boolean;
}

type PriceErrors = { minPrice?: string; maxPrice?: string };

/**
 * Search, filter and sort controls shared by the public directory and the
 * owner/admin management page.
 *
 * Important: the parent should render this with `key={appliedQueryString}`.
 * When the applied URL filters change (browser back, reset, …) the component
 * remounts and its draft state starts fresh from `values` — no effect needed.
 */
export function TurfFilters({
  values,
  onApply,
  onReset,
  includeStatus = false,
}: TurfFiltersProps) {
  const formId = useId();
  const [draft, setDraft] = useState<TurfFiltersState>(values);
  const [priceErrors, setPriceErrors] = useState<PriceErrors>({});

  function update<K extends keyof TurfFiltersState>(
    key: K,
    value: TurfFiltersState[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    if (key === "minPrice") {
      setPriceErrors((current) => ({ ...current, minPrice: undefined }));
    } else if (key === "maxPrice") {
      setPriceErrors((current) => ({ ...current, maxPrice: undefined }));
    }
  }

  function apply(next: TurfFiltersState) {
    const errors = validateFilterPrices(next.minPrice, next.maxPrice);
    if (errors.minPrice || errors.maxPrice) {
      setPriceErrors(errors);
      return;
    }

    setPriceErrors({});
    onApply({
      ...next,
      search: next.search.trim(),
      location: next.location.trim(),
      minPrice: next.minPrice.trim(),
      maxPrice: next.maxPrice.trim(),
      sort: isTurfSort(next.sort) ? next.sort : "newest",
      status:
        includeStatus && isTurfStatusFilter(next.status) ? next.status : "all",
      page: 1,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(draft);
  }

  function handleReset() {
    setDraft(createDefaultFilters());
    setPriceErrors({});
    onReset();
  }

  function handleSortChange(value: string) {
    if (!isTurfSort(value)) return;
    const next: TurfFiltersState = { ...draft, sort: value as TurfSort };
    setDraft(next);
    apply(next);
  }

  function handleStatusChange(value: string) {
    if (!isTurfStatusFilter(value)) return;
    const next: TurfFiltersState = { ...draft, status: value as TurfStatusFilter };
    setDraft(next);
    apply(next);
  }

  const activeCount = countActiveFilters(values);
  const actionsColSpan = includeStatus ? "lg:col-span-6" : "lg:col-span-8";

  return (
    <section
      aria-labelledby={`${formId}-heading`}
      className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={`${formId}-heading`}
          className="flex items-center gap-2.5 font-display text-xl font-bold tracking-wide text-white uppercase"
        >
          <SlidersIcon className="size-5 text-pitch-400" />
          Find your turf
        </h2>
        <p className="text-xs text-mist-400">
          {activeCount > 0
            ? `${activeCount} filter${activeCount === 1 ? "" : "s"} applied`
            : "Search, filter and sort the list"}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <FormField
            label="Search"
            type="search"
            name="search"
            placeholder="Turf name, area or amenity"
            maxLength={100}
            value={draft.search}
            onChange={(event) => update("search", event.target.value)}
            trailing={<SearchIcon aria-hidden className="size-4 text-mist-400" />}
          />
        </div>

        <div className="lg:col-span-3">
          <FormField
            label="City"
            type="text"
            name="location"
            placeholder="e.g. Pune"
            maxLength={80}
            autoComplete="address-level2"
            value={draft.location}
            onChange={(event) => update("location", event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <SelectField
            label="Sport"
            name="sport"
            value={draft.sport}
            onChange={(event) =>
              update("sport", isSport(event.target.value) ? (event.target.value as Sport) : "")
            }
          >
            <option value="">All sports</option>
            {SPORTS.map((sport) => (
              <option key={sport} value={sport}>
                {SPORT_LABELS[sport]}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="lg:col-span-3">
          <SelectField
            label="Sort by"
            name="sort"
            value={draft.sort}
            onChange={(event) => handleSortChange(event.target.value)}
          >
            {TURF_SORT_OPTIONS.map((sort) => (
              <option key={sort} value={sort}>
                {TURF_SORT_LABELS[sort]}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="lg:col-span-2">
          <FormField
            label="Min price (₹ / hr)"
            type="text"
            name="minPrice"
            inputMode="decimal"
            placeholder="0"
            value={draft.minPrice}
            error={priceErrors.minPrice}
            onChange={(event) => update("minPrice", event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <FormField
            label="Max price (₹ / hr)"
            type="text"
            name="maxPrice"
            inputMode="decimal"
            placeholder="Any"
            value={draft.maxPrice}
            error={priceErrors.maxPrice}
            onChange={(event) => update("maxPrice", event.target.value)}
          />
        </div>

        {includeStatus ? (
          <div className="lg:col-span-2">
            <SelectField
              label="Visibility"
              name="status"
              value={draft.status}
              onChange={(event) => handleStatusChange(event.target.value)}
            >
              {TURF_STATUS_FILTERS.map((status) => (
                <option key={status} value={status}>
                  {TURF_STATUS_LABELS[status]}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}

        <div
          className={`flex flex-col gap-2.5 sm:flex-row sm:items-end lg:self-end ${actionsColSpan}`}
        >
          <button type="submit" className={`${PRIMARY_BUTTON} w-full sm:w-auto`}>
            <SearchIcon className="size-4" />
            Apply filters
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isDefaultFilters(draft, includeStatus)}
            className={`${SECONDARY_BUTTON} w-full sm:w-auto`}
          >
            <RefreshIcon className="size-4" />
            Reset
          </button>
        </div>
      </form>
    </section>
  );
}
