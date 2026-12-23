import type { RequestStatus, SongRequest } from "@/lib/types";

export function orderGuestRequests(items: SongRequest[]) {
  const active = items.filter((item) => item.status !== "rejected");
  return active.sort((a, b) => {
    const playedA = a.status === "played" ? 1 : 0;
    const playedB = b.status === "played" ? 1 : 0;
    return playedA - playedB || b.vote_count - a.vote_count || b.created_at.localeCompare(a.created_at);
  });
}

const STATUS_RANK: Record<RequestStatus, number> = {
  playing: 0,
  pending: 1,
  approved: 2,
  played: 3,
  rejected: 4,
};

export function sortedQueue(items: SongRequest[]) {
  return [...items].sort((a, b) => {
    return (
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      b.vote_count - a.vote_count ||
      a.created_at.localeCompare(b.created_at)
    );
  });
}

export function filterDashboardRequests(
  items: SongRequest[],
  statusFilter: "all" | RequestStatus,
  query: string,
) {
  const needle = query.toLocaleLowerCase().trim();
  return sortedQueue(items).filter((item) => {
    const search = `${item.title} ${item.artist} ${item.requester}`.toLocaleLowerCase();
    return (statusFilter === "all" || item.status === statusFilter) && (!needle || search.includes(needle));
  });
}
