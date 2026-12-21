import { Disc3 } from "lucide-react";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>
      <span className="grid size-8 place-items-center rounded-xl bg-lime text-ink">
        <Disc3 size={19} strokeWidth={2.2} />
      </span>
      <span>Request<span className="text-violet">Live</span></span>
    </span>
  );
}
