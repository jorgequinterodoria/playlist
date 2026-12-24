import { connection, NextResponse } from "next/server";
import { logServerError } from "@/lib/server/logger";
import { loadSignupCapacity } from "@/lib/server/signup-limit";

export async function GET() {
  await connection();
  try {
    const capacity = await loadSignupCapacity();
    return NextResponse.json(capacity, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("auth.capacity", "Could not load signup capacity", error);
    return NextResponse.json(
      { error: "No se pudo consultar la disponibilidad de registro." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
