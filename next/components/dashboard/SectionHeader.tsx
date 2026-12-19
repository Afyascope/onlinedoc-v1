import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeader({ title, description, action, className }: SectionHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 mb-4", className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-primary font-primary">{title}</h2>
        {description && (
          <p className="text-sm text-neutral-500 font-secondary mt-0.5">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0 max-w-full">{action}</div>}
    </div>
  );
}
