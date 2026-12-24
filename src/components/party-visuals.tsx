const EQUALIZER_BARS = [55, 100, 72, 88, 60];

type LiveEqualizerProps = {
  className?: string;
  barClassName?: string;
};

export function LiveEqualizer({ className = "", barClassName = "w-[3px] bg-current" }: LiveEqualizerProps) {
  return (
    <span
      className={`inline-flex items-end gap-[3px] ${className}`}
      aria-hidden="true"
      data-live-equalizer=""
    >
      {EQUALIZER_BARS.map((height, index) => (
        <span
          key={index}
          className={`eq-bar block shrink-0 rounded-full ${barClassName}`}
          style={{
            height: `${height}%`,
            animationDelay: `${index * -0.16}s`,
            animationDuration: `${780 + (index % 3) * 120}ms`,
          }}
        />
      ))}
    </span>
  );
}

export function PlayingBoom({ className = "" }: { className?: string }) {
  return (
    <span
      className={`playing-boom pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
      aria-hidden="true"
      data-playing-boom=""
    />
  );
}
