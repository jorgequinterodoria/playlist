type ExplicitBadgeProps = {
  inverted?: boolean;
  className?: string;
};

export function ExplicitBadge({ inverted = false, className = "" }: ExplicitBadgeProps) {
  return (
    <span
      role="img"
      aria-label="Contenido explícito"
      title="Contenido explícito"
      className={`inline-grid size-4 shrink-0 place-items-center rounded-[3px] text-[9px] font-bold leading-none ${inverted ? "bg-white text-ink" : "bg-ink text-white"} ${className}`}
    >
      E
    </span>
  );
}
