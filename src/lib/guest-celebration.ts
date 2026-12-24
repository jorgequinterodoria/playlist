import type { RequestStatus, SongRequest } from "@/lib/types";

export function findNewlyPlayingOwnRequest(
  requests: SongRequest[],
  previousStatuses: ReadonlyMap<string, RequestStatus>,
  myRequestIds: ReadonlySet<string>,
  celebratedIds: ReadonlySet<string>,
) {
  return (
    requests.find(
      (request) =>
        request.status === "playing" &&
        previousStatuses.get(request.id) !== "playing" &&
        myRequestIds.has(request.id) &&
        !celebratedIds.has(request.id),
    ) ?? null
  );
}
