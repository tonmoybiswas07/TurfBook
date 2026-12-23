import { LoaderIcon } from "@/components/ui/Icons";

interface PageLoaderProps {
  label?: string;
  /** Fill the whole viewport (used while checking a session on a protected page). */
  fullScreen?: boolean;
}

/** Centered spinner with a short status message. */
export function PageLoader({ label = "Loading…", fullScreen = false }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex w-full flex-col items-center justify-center gap-4 px-5 text-center ${
        fullScreen ? "min-h-screen" : "min-h-[45vh] py-16"
      }`}
    >
      <LoaderIcon className="size-8 animate-spin text-pitch-400" />
      <p className="text-sm font-medium text-mist-300">{label}</p>
    </div>
  );
}
