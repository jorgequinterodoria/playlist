import { describe, expect, it } from "vitest";
import { authErrorMessage } from "@/lib/auth-messages";
import {
  buildSignupCapacity,
  DEFAULT_EXTRA_SIGNUP_LIMIT,
  parseExtraSignupLimit,
} from "@/lib/signup-limit";

describe("signup capacity", () => {
  it("allows 20 additional DJs after the owner account", () => {
    expect(buildSignupCapacity(1)).toEqual({ limit: 20, used: 0, remaining: 20, open: true });
    expect(buildSignupCapacity(20)).toEqual({ limit: 20, used: 19, remaining: 1, open: true });
    expect(buildSignupCapacity(21)).toEqual({ limit: 20, used: 20, remaining: 0, open: false });
    expect(buildSignupCapacity(25)).toEqual({ limit: 20, used: 20, remaining: 0, open: false });
  });

  it("handles zero existing users and custom limits", () => {
    expect(buildSignupCapacity(0, 5)).toEqual({ limit: 5, used: 0, remaining: 5, open: true });
    expect(buildSignupCapacity(1, 0)).toEqual({ limit: 0, used: 0, remaining: 0, open: false });
    expect(buildSignupCapacity(1, -3)).toEqual({ limit: 0, used: 0, remaining: 0, open: false });
  });

  it("parses env values and falls back to the default of 20", () => {
    expect(DEFAULT_EXTRA_SIGNUP_LIMIT).toBe(20);
    expect(parseExtraSignupLimit(undefined)).toBe(20);
    expect(parseExtraSignupLimit("")).toBe(20);
    expect(parseExtraSignupLimit("abc")).toBe(20);
    expect(parseExtraSignupLimit("-2")).toBe(20);
    expect(parseExtraSignupLimit("0")).toBe(0);
    expect(parseExtraSignupLimit("12")).toBe(12);
  });

  it("maps the database signup limit error to a clear message", () => {
    expect(authErrorMessage({ message: "signup_limit_reached" })).toContain("límite de DJs");
    expect(authErrorMessage({ message: "Database error saving new user" })).toContain("cupo de DJs");
  });
});
