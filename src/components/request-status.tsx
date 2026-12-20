import type { RequestStatus } from "@/lib/types";

const statusLabels: Record<RequestStatus, string> = {
  pending: "En espera",
  approved: "En cola",
  playing: "Sonando",
  played: "Reproducida",
  rejected: "No disponible",
};

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  return <span className={`status-pill status-${status}`}>{statusLabels[status]}</span>;
}
