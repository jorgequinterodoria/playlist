import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { hashSecret } from "@/lib/server/security";

const DEVICE_COOKIE = "rl_device";
const DEVICE_ID_PATTERN = /^[0-9a-f]{32}$/;
const SIGNATURE_PATTERN = /^[0-9a-f]{64}$/;

export type DeviceIdentity = {
  deviceId: string;
  issuedToken: string | null;
};

function signDeviceId(id: string) {
  return hashSecret(`device:${id}`);
}

function tokenForId(id: string) {
  return `${id}.${signDeviceId(id)}`;
}

function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

function parseDeviceToken(raw: string) {
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [id, signature] = parts;
  if (!DEVICE_ID_PATTERN.test(id) || !SIGNATURE_PATTERN.test(signature)) return null;
  const expected = signDeviceId(id);
  const actualBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actualBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  return id;
}

export function resolveDevice(request: Request): DeviceIdentity {
  const raw = readCookie(request.headers.get("cookie"), DEVICE_COOKIE);
  const existingId = raw ? parseDeviceToken(raw) : null;
  if (existingId) return { deviceId: existingId, issuedToken: null };

  const deviceId = randomBytes(16).toString("hex");
  return { deviceId, issuedToken: tokenForId(deviceId) };
}

export function attachDeviceCookie<T extends NextResponse>(response: T, identity: DeviceIdentity): T {
  if (identity.issuedToken) {
    response.cookies.set({
      name: DEVICE_COOKIE,
      value: identity.issuedToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
