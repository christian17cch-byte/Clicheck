import { cn } from "@/lib/utils";

export function Logo({
  className,
  wordmark = true,
}: {
  className?: string;
  wordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <img
        src="/clicheck-logo.png"
        alt="Clicheck"
       className="h-24 w-24 shrink-0 object-contain"
      />

      {wordmark && (
        <span className="text-lg font-extrabold tracking-tight">
          Clicheck
        </span>
      )}
    </span>
  );
}