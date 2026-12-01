import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const statusStyles: Record<
  string,
  { badge: string; dot: string; text: string }
> = {
  OPEN: {
    badge: "bg-[#5B9CD5]/10",
    dot: "bg-[#5B7FF0]",
    text: "text-[#5B7FF0]",
  },
  RESOLVED: {
    badge: "bg-[#10B981]/10",
    dot: "bg-[#10B981]",
    text: "text-[#10B981]",
  },
  CLOSED: {
    badge: "bg-[#ADAAAA]/15",
    dot: "bg-[#8B93B8]",
    text: "text-[#8B93B8]",
  },
  IN_PROGRESS: {
    badge: "bg-[#F59E0B]/10",
    dot: "bg-[#F59E0B]",
    text: "text-[#F59E0B]",
  },
};

const fallbackStatusStyle = {
  badge: "bg-[#ADAAAA]/15",
  dot: "bg-[#8B93B8]",
  text: "text-[#8B93B8]",
};

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function StatusBadge({ status, detailed = false }: { status: string; detailed?: boolean }) {
  const normalizedStatus = status.toUpperCase();
  const styles = statusStyles[normalizedStatus] ?? fallbackStatusStyle;
  const showCheck = detailed && normalizedStatus === "RESOLVED";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-sm font-normal leading-none",
        styles.badge,
        styles.text,
        detailed && "gap-2 rounded-full px-3 py-2 text-xs font-semibold",
        showCheck && "bg-[#E0F6EF] text-[#087D5A]",
      )}
    >
      {showCheck ? (
        <span className="flex size-3.5 items-center justify-center rounded-full bg-[#0D9B6A]">
          <Check className="size-2.5 text-white" strokeWidth={3} aria-hidden="true" />
        </span>
      ) : (
        <span className={cn("size-2 rounded-full", styles.dot)} />
      )}
      {formatStatus(normalizedStatus)}
    </span>
  );
}
