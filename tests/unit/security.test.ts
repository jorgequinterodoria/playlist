import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveDevice } from "@/lib/server/device";
import { clientIp, isUuid, requestHostKey, slugify } from "@/lib/server/security";

const originalSecret = process.env.APP_SECRET;

beforeAll(() => {
  process.env.APP_SECRET = "test-secret-with-at-least-32-characters-123456";
});

afterAll(() => {
  if (originalSecret === undefined) delete process.env.APP_SECRET;
  else process.env.APP_SECRET = originalSecret;
});

describe("slugify", () => {
  it("removes accents and normalizes separators", () => {
    expect(slugify("  Boda de Sofía & Dani  ")).toBe("boda-de-sofia-dani");
  });

  it("truncates long slugs to 54 characters", () => {
    expect(slugify("a".repeat(100)).length).toBe(54);
  });
});

describe("isUuid", () => {
  it("accepts valid UUIDs and rejects malformed values", () => {
    expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
    expect(isUuid("123e4567-e89b-12d3-a456")).toBe(false);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});

describe("request helpers", () => {
  it("extracts the first forwarded IP and falls back to x-real-ip", () => {
    expect(clientIp(new Request("https://example.com", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } }))).toBe("1.2.3.4");
    expect(clientIp(new Request("https://example.com", { headers: { "x-real-ip": "9.9.9.9" } }))).toBe("9.9.9.9");
    expect(clientIp(new Request("https://example.com"))).toBe("unknown");
  });

  it("reads bearer host keys", () => {
    expect(requestHostKey(new Request("https://example.com", { headers: { authorization: "Bearer secret" } }))).toBe("secret");
    expect(requestHostKey(new Request("https://example.com", { headers: { authorization: "Basic abc" } }))).toBeNull();
  });
});

describe("device cookie tokens", () => {
  it("issues a signed token that resolves to the same device", () => {
    const issued = resolveDevice(new Request("https://example.com"));
    expect(issued.deviceId).toMatch(/^[0-9a-f]{32}$/);
    expect(issued.issuedToken).toMatch(/^[0-9a-f]{32}\.[0-9a-f]{64}$/);

    const resolved = resolveDevice(
      new Request("https://example.com", { headers: { cookie: `rl_device=${issued.issuedToken}` } }),
    );
    expect(resolved.deviceId).toBe(issued.deviceId);
    expect(resolved.issuedToken).toBeNull();
  });

  it("rejects tampered tokens and issues a new identity", () => {
    const issued = resolveDevice(new Request("https://example.com"));
    const tampered = `${issued.deviceId}.${"0".repeat(64)}`;
    const resolved = resolveDevice(
      new Request("https://example.com", { headers: { cookie: `rl_device=${tampered}` } }),
    );
    expect(resolved.deviceId).not.toBe(issued.deviceId);
    expect(resolved.issuedToken).not.toBeNull();
  });
});
