export type RequestStatus =
  | "pending"
  | "approved"
  | "playing"
  | "played"
  | "rejected";

export type EventRecord = {
  id: string;
  name: string;
  starts_at: string | null;
  slug: string;
  request_limit: number;
  approval_mode: boolean;
  is_paused: boolean;
  is_public: boolean;
  pin_required: boolean;
  created_at: string;
};

export type SongRequest = {
  id: string;
  event_id: string;
  title: string;
  artist: string;
  note: string;
  requester: string;
  status: RequestStatus;
  vote_count: number;
  is_explicit: boolean;
  created_at: string;
  updated_at: string;
};

export type EventResponse = {
  event: EventRecord;
  requests: SongRequest[];
  historyHasMore?: boolean;
  historyNextBefore?: string | null;
  historyNextBeforeId?: string | null;
};

export type DjProfile = {
  artistName: string;
  instagram: string;
  facebook: string;
};
