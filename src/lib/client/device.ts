"use client";

import { useMemo, useSyncExternalStore } from "react";

const DEVICE_KEY = "requestlive-device";
const VOTES_KEY = "requestlive-votes";
const VOTES_EVENT = "requestlive:votes-changed";

let memoryDeviceId: string | null = null;
const memoryVotes = new Set<string>();

export function createClientId() {
  const cryptoApi = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  if (cryptoApi?.getRandomValues) {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getDeviceId() {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = createClientId();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    memoryDeviceId ??= createClientId();
    return memoryDeviceId;
  }
}

export function getVotedRequestIds() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(VOTES_KEY) ?? "[]");
    return new Set<string>(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set<string>(memoryVotes);
  }
}

export function rememberVote(requestId: string) {
  memoryVotes.add(requestId);
  try {
    const votes = getVotedRequestIds();
    votes.add(requestId);
    window.localStorage.setItem(VOTES_KEY, JSON.stringify([...votes]));
  } catch {
    // Storage can be unavailable (private mode); the in-memory set still covers this session.
  }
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
  try {
    return window.localStorage.getItem(VOTES_KEY) ?? "[]";
  } catch {
    return JSON.stringify([...memoryVotes]);
  }
}

export function useVotedRequestIds() {
  const snapshot = useSyncExternalStore(subscribeToVotes, getVotesSnapshot, () => "[]");
  return useMemo(() => {
    try {
      const parsed = JSON.parse(snapshot);
      return new Set<string>(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set<string>();
    }
  }, [snapshot]);
}
