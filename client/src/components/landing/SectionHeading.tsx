import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  align?: "left" | "center";
}

/** Consistent section intro: small green label, big display title, optional copy. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: SectionHeadingProps) {
  const isCentered = align === "center";

  return (
    <div className={isCentered ? "mx-auto max-w-2xl text-center" : "max-w-3xl"}>
      <p
        className={`flex items-center gap-3 font-mono text-[11px] font-medium tracking-[0.28em] text-pitch-400 uppercase sm:text-xs ${
          isCentered ? "justify-center" : ""
        }`}
      >
        <span aria-hidden className="h-px w-7 bg-pitch-400/70" />
        {eyebrow}
        {isCentered && <span aria-hidden className="h-px w-7 bg-pitch-400/70" />}
      </p>

      <h2 className="mt-4 font-display text-4xl leading-[0.95] font-extrabold tracking-tight text-white uppercase sm:text-5xl lg:text-[3.5rem]">
        {title}
      </h2>

      {description && (
        <p
          className={`mt-5 max-w-2xl text-base leading-relaxed text-mist-300 sm:text-lg ${
            isCentered ? "mx-auto" : ""
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
