import { describe, expect, it } from "vitest";
import { safeRequestPath } from "@/lib/server/logger";

describe("safeRequestPath", () => {
  it("strips query strings and fragments to avoid logging sensitive params", () => {
    expect(safeRequestPath("/auth/callback?code=secret&next=/dashboard")).toBe("/auth/callback");
    expect(safeRequestPath("/e/boda#invitados")).toBe("/e/boda");
  });

  it("falls back to root and caps very long paths", () => {
    expect(safeRequestPath("")).toBe("/");
    expect(safeRequestPath("?code=secret")).toBe("/");
    expect(safeRequestPath(`/${"a".repeat(600)}`)).toHaveLength(512);
  });
});
