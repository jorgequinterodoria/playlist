import { ImageResponse } from "next/og";
import { loadEventBySlug } from "@/lib/server/event-data";
import { logServerError } from "@/lib/server/logger";

export const alt = "RequestLive — Pide y vota canciones en vivo";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await loadEventBySlug(slug, { publicOnly: true }).catch((error: unknown) => {
    logServerError("events.og_image", "Could not load event for OG image", error, { slug });
    return null;
  });
  const title = event?.name ?? "RequestLive";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#ffffff",
          background:
            "radial-gradient(circle at 88% 12%, rgba(112,91,200,0.55), transparent 48%), #20212b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 700 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              background: "#d7ed85",
              color: "#20212b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
            }}
          >
            RL
          </div>
          RequestLive
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 24, letterSpacing: 4, color: "#d7ed85", textTransform: "uppercase" }}>
            La cola en vivo
          </div>
          <div
            style={{
              fontSize: title.length > 34 ? 64 : 82,
              fontWeight: 700,
              lineHeight: 1.05,
              maxWidth: 1000,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 30, color: "rgba(255,255,255,0.72)" }}>
            Pide tu canción y vota por la siguiente en sonar.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
