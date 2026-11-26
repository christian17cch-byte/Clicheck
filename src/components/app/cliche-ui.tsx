import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ALERT_LABELS, consumedPercent, formatMeters, type AlertLevel } from "@/lib/cliche";

const DOT: Record<AlertLevel, string> = {
  green: "bg-ok",
  yellow: "bg-warn",
  orange: "bg-high",
  red: "bg-critical",
  retired: "bg-retired",
};

const BAR: Record<AlertLevel, string> = {
  green: "bg-ok",
  yellow: "bg-warn",
  orange: "bg-high",
  red: "bg-critical",
  retired: "bg-retired",
};

export function asLevel(v: string | null | undefined): AlertLevel {
  return v === "yellow" || v === "orange" || v === "red" || v === "retired" ? v : "green";
}

export function StatusBadge({ level, className }: { level: string | null | undefined; className?: string }) {
  const l = asLevel(level);
  return (
    <Badge variant={l} className={className}>
      <span className={cn("size-1.5 rounded-full", DOT[l])} />
      {ALERT_LABELS[l]}
    </Badge>
  );
}

export function StatusDot({ level, className }: { level: string | null | undefined; className?: string }) {
  return <span className={cn("inline-block size-2.5 rounded-full", DOT[asLevel(level)], className)} />;
}

const INK: Record<string, string> = {
  cyan: "bg-ink-cyan",
  magenta: "bg-ink-magenta",
  yellow: "bg-ink-yellow",
  black: "bg-ink-black",
  white: "bg-ink-white",
  varnish: "bg-varnish",
  pantone: "bg-pantone",
  custom: "bg-ink-custom",
};

export function ColorChip({ type, className }: { type: string | null | undefined; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-4 shrink-0 rounded-[3px] border border-foreground/15 shadow-card",
        INK[type ?? "custom"] ?? INK["custom"],
        className,
      )}
    />
  );
}

export function LifeBar({
  accumulated,
  life,
  level,
  className,
  showLabels = false,
}: {
  accumulated: number;
  life: number;
  level: string | null | undefined;
  className?: string;
  showLabels?: boolean;
}) {
  const pct = consumedPercent(accumulated, life);
  const width = Math.min(100, Math.max(0, pct));
  return (
    <div className={cn("w-full", className)}>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", BAR[asLevel(level)])} style={{ width: `${width}%` }} />
      </div>
      {showLabels && (
        <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
          <span className="num">{formatMeters(accumulated)}</span>
          <span className="num">{pct.toString().replace(".", ",")} %</span>
        </div>
      )}
    </div>
  );
}

export function PercentText({ accumulated, life }: { accumulated: number; life: number }) {
  return <span className="num">{consumedPercent(accumulated, life).toString().replace(".", ",")} %</span>;
}
