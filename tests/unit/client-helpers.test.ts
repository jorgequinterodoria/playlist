import { describe, expect, it } from "vitest";
import { authErrorMessage } from "@/lib/auth-messages";
import { readJson } from "@/lib/client/http";

describe("authErrorMessage", () => {
  it("maps known Supabase error codes to Spanish messages", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe("Correo o contraseña incorrectos.");
    expect(authErrorMessage({ code: "email_not_confirmed" })).toContain("Confirma tu correo");
    expect(authErrorMessage({ code: "weak_password" })).toContain("contraseña");
    expect(authErrorMessage({ code: "captcha_failed" })).toContain("antibots");
    expect(authErrorMessage({ code: "over_request_rate_limit" })).toContain("Espera unos minutos");
  });

  it("falls back to a friendly message for unknown errors", () => {
    expect(authErrorMessage({ code: "unknown_error", message: "boom" })).toBe(
      "No se pudo completar el acceso. Inténtalo de nuevo.",
    );
  });
});

describe("readJson", () => {
  it("returns parsed JSON objects", async () => {
    const response = new Response(JSON.stringify({ error: "Fallo" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
    await expect(readJson(response, "Error genérico")).resolves.toEqual({ error: "Fallo" });
  });

  it("throws the fallback message for non-JSON error pages", async () => {
    const response = new Response("<html>Bad gateway</html>", { status: 502 });
    await expect(readJson(response, "No se pudo cargar.")).rejects.toThrow("No se pudo cargar.");
  });

  it("throws the fallback message for non-object JSON values", async () => {
    const response = new Response(JSON.stringify([1, 2, 3]));
    await expect(readJson(response, "Respuesta inesperada.")).rejects.toThrow("Respuesta inesperada.");
  });
});
