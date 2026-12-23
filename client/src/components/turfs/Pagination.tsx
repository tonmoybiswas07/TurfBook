import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import type { TurfPagination } from "@/lib/turfs";

interface PaginationProps {
  pagination: TurfPagination;
  /** Builds the URL for a page number (keeps all current filters). */
  makeHref: (page: number) => string;
  /** Plural noun for the summary line, e.g. "turfs". */
  itemLabel?: string;
}

type PageItem = number | "ellipsis";

/** 1 … 4 [5] 6 … 12 — always shows first, last and neighbours of current. */
function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  if (current <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (current >= total - 2) {
    pages.add(total - 1);
    pages.add(total - 2);
    pages.add(total - 3);
  }

  const sorted = [...pages]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);

  const items: PageItem[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous === 2) {
      items.push(previous + 1);
    } else if (previous && page - previous > 2) {
      items.push("ellipsis");
    }
    items.push(page);
    previous = page;
  }
  return items;
}

const navButtonClasses =
  "inline-flex size-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-mist-200 transition hover:border-pitch-400/40 hover:bg-pitch-400/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400";

const disabledButtonClasses =
  "inline-flex size-10 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.02] text-mist-400/40";

/** Page links plus a "Showing 1–12 of 34 turfs" summary. */
export function Pagination({
  pagination,
  makeHref,
  itemLabel = "turfs",
}: PaginationProps) {
  const { page, limit, total, totalPages, hasNextPage, hasPrevPage } = pagination;

  if (total === 0) return null;

  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(page * limit, total);
  const items = getPageItems(page, totalPages);

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-6 sm:flex-row">
      <p className="text-sm text-mist-300">
        Showing{" "}
        <span className="font-semibold text-white">
          {firstItem}–{lastItem}
        </span>{" "}
        of <span className="font-semibold text-white">{total}</span> {itemLabel}
      </p>

      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          {hasPrevPage ? (
            <Link
              href={makeHref(page - 1)}
              aria-label="Previous page"
              className={navButtonClasses}
            >
              <ChevronLeftIcon className="size-4" />
            </Link>
          ) : (
            <span aria-disabled="true" className={disabledButtonClasses}>
              <ChevronLeftIcon className="size-4" />
            </span>
          )}

          {items.map((item, index) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${index}`}
                aria-hidden
                className="grid size-10 place-items-center text-sm text-mist-400"
              >
                …
              </span>
            ) : item === page ? (
              <span
                key={item}
                aria-current="page"
                className="inline-flex size-10 items-center justify-center rounded-full bg-pitch-500 text-sm font-semibold text-navy-950"
              >
                {item}
              </span>
            ) : (
              <Link
                key={item}
                href={makeHref(item)}
                aria-label={`Page ${item}`}
                className={`${navButtonClasses} text-sm font-medium`}
              >
                {item}
              </Link>
            ),
          )}

          {hasNextPage ? (
            <Link
              href={makeHref(page + 1)}
              aria-label="Next page"
              className={navButtonClasses}
            >
              <ChevronRightIcon className="size-4" />
            </Link>
          ) : (
            <span aria-disabled="true" className={disabledButtonClasses}>
              <ChevronRightIcon className="size-4" />
            </span>
          )}
        </nav>
      ) : null}
    </div>
  );
}
