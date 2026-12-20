"use client";

import { useMemo, useSyncExternalStore } from "react";

const DEVICE_KEY = "requestlive-device";
const VOTES_KEY = "requestlive-votes";
const VOTES_EVENT = "requestlive:votes-changed";

export function getDeviceId() {
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = window.crypto.randomUUID();
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function getVotedRequestIds() {
  try {
    return new Set<string>(JSON.parse(window.localStorage.getItem(VOTES_KEY) ?? "[]"));
  } catch {
    return new Set<string>();
  }
}

export function rememberVote(requestId: string) {
  const votes = getVotedRequestIds();
  votes.add(requestId);
  window.localStorage.setItem(VOTES_KEY, JSON.stringify([...votes]));
  window.dispatchEvent(new Event(VOTES_EVENT));
}

function subscribeToVotes(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(VOTES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(VOTES_EVENT, callback);
  };
}

function getVotesSnapshot() {
  return window.localStorage.getItem(VOTES_KEY) ?? "[]";
}

export function useVotedRequestIds() {
  const snapshot = useSyncExternalStore(subscribeToVotes, getVotesSnapshot, () => "[]");
  return useMemo(() => {
    try {
      return new Set<string>(JSON.parse(snapshot));
    } catch {
      return new Set<string>();
    }
  }, [snapshot]);
}
