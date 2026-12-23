"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Download, FileImage, Link2 } from "lucide-react";
import type { DjProfile } from "@/lib/types";

export function QrCard({ url, profile, profileLoading }: { url: string; profile: DjProfile; profileLoading: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [actionError, setActionError] = useState("");
  const [creatingPoster, setCreatingPoster] = useState(false);

  function downloadSvg() {
    if (!svgRef.current) return;
    const source = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "requestlive-qr.svg";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function downloadPoster() {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas) {
      setActionError("No se pudo preparar el código QR.");
      return;
    }
    setCreatingPoster(true);
    setActionError("");
    try {
      const template = new Image();
      template.src = "/request-poster-template.png";
      await template.decode();

      const poster = document.createElement("canvas");
      poster.width = template.naturalWidth;
      poster.height = template.naturalHeight;
      const context = poster.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la imagen.");

      context.drawImage(template, 0, 0);
      context.fillStyle = "#ffffff";
      context.fillRect(137, 600, 750, 717);
      context.drawImage(qrCanvas, 172, 618, 680, 680);

      const details: Array<
        | { kind: "text"; text: string; bold?: boolean }
        | { kind: "instagram" }
        | { kind: "facebook" }
      > = [];
      if (profile.artistName.trim()) {
        details.push({ kind: "text", text: shorten(profile.artistName.trim(), 48), bold: true });
      }
      const instagramHandle = profile.instagram.trim() ? socialHandle("Instagram", profile.instagram) : "";
      if (instagramHandle) {
        if (details.length) details.push({ kind: "text", text: " - " });
        details.push({ kind: "instagram" });
        details.push({ kind: "text", text: instagramHandle });
      }
      const facebookHandle = profile.facebook.trim() ? socialHandle("Facebook", profile.facebook) : "";
      if (facebookHandle) {
        if (details.length) details.push({ kind: "text", text: " - " });
        details.push({ kind: "facebook" });
        details.push({ kind: "text", text: facebookHandle });
      }

      drawProfileLine(context, details, poster.width);

      const blob = await new Promise<Blob>((resolve, reject) => {
        poster.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("No se pudo generar el archivo PNG."));
        }, "image/png");
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "requestlive-afiche-qr.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo descargar el afiche.");
    } finally {
      setCreatingPoster(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setActionError("");
    } catch {
      setActionError("No se pudo copiar. Selecciona y copia el enlace.");
    }
  }

  return (
    <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="eyebrow">LISTO PARA COMPARTIR</p>
          <h2 className="mt-1 text-lg font-semibold">Tu código QR</h2>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-lime/40 text-ink"><Link2 size={17} /></span>
      </div>
      <div className="grid place-items-center rounded-2xl bg-[#f7f7f3] p-5">
        <QRCodeSVG ref={svgRef} value={url} size={172} level="H" includeMargin bgColor="#f7f7f3" title="Código QR del evento" />
        <QRCodeCanvas ref={canvasRef} value={url} size={600} level="H" includeMargin bgColor="#ffffff" className="hidden" aria-hidden="true" />
      </div>
      <p className="mt-3 truncate rounded-xl bg-cloud px-3 py-2 text-center text-xs text-muted">{url}</p>
      {actionError && <p role="alert" className="mt-2 text-center text-[10px] text-[#8c352a]">{actionError}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" onClick={() => void downloadPoster()} aria-label="Descargar afiche PNG" disabled={creatingPoster || profileLoading} className="button-subtle justify-center text-xs"><Download size={14} aria-hidden="true" /> {profileLoading ? "Cargando..." : creatingPoster ? "Creando..." : "Afiche"}</button>
        <button type="button" onClick={downloadSvg} aria-label="Descargar código QR en SVG" className="button-subtle justify-center text-xs"><FileImage size={14} aria-hidden="true" /> SVG</button>
        <button type="button" onClick={copyLink} aria-label="Copiar enlace del evento" className="button-subtle justify-center text-xs"><Link2 size={14} aria-hidden="true" /> Copiar</button>
      </div>
    </section>
  );
}

type PosterProfilePart =
  | { kind: "text"; text: string; bold?: boolean }
  | { kind: "instagram" }
  | { kind: "facebook" };

function drawProfileLine(
  context: CanvasRenderingContext2D,
  parts: PosterProfilePart[],
  canvasWidth: number,
) {
  if (!parts.length) return;

  const baseline = 1490;
  const baseFontSize = 22;
  const gap = 5;
  let fontSize = baseFontSize;
  let partWidths: number[] = [];

  const measureParts = () => parts.map((part) => {
    if (part.kind === "instagram") return fontSize * 0.9;
    if (part.kind === "facebook") return fontSize * 0.65;
    context.font = `${part.bold ? "700 " : ""}${fontSize}px Arial, sans-serif`;
    return context.measureText(part.text).width;
  });

  partWidths = measureParts();
  while (partWidths.reduce((total, width) => total + width, 0) + gap * (parts.length - 1) > 920 && fontSize > 14) {
    fontSize -= 1;
    partWidths = measureParts();
  }

  const contentWidth = partWidths.reduce((total, width) => total + width, 0) + gap * (parts.length - 1);
  let x = (canvasWidth - contentWidth) / 2;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";

  parts.forEach((part, index) => {
    const width = partWidths[index];
    if (part.kind === "text") {
      context.font = `${part.bold ? "700 " : ""}${fontSize}px Arial, sans-serif`;
      context.fillStyle = "#fffaf0";
      context.fillText(part.text, x, baseline, width);
    } else if (part.kind === "instagram") {
      drawInstagramIcon(context, x, baseline - fontSize * 0.9, fontSize * 0.9);
    } else {
      context.font = `700 ${fontSize * 1.15}px Arial, sans-serif`;
      context.fillStyle = "#a8ed00";
      context.fillText("f", x, baseline);
    }
    x += width + gap;
  });
}

function drawInstagramIcon(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.save();
  context.strokeStyle = "#a8ed00";
  context.fillStyle = "#a8ed00";
  context.lineWidth = Math.max(1.5, size * 0.09);
  context.beginPath();
  context.roundRect(x + 1, y + 1, size - 2, size - 2, size * 0.25);
  context.stroke();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size * 0.22, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(x + size * 0.73, y + size * 0.28, size * 0.06, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function socialHandle(platform: "Instagram" | "Facebook", value: string) {
  const trimmed = value.trim();
  const urlValue = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(urlValue);
    const host = url.hostname.replace(/^www\./i, "");
    if (host === "instagram.com" || host === "facebook.com" || host === "m.facebook.com" || host === "fb.com") {
      const path = url.pathname.split("/").filter(Boolean)[0];
      const profileId = platform === "Facebook" && path === "profile.php" ? url.searchParams.get("id") : null;
      const handle = path && path !== "profile.php" ? path : profileId ?? "";
      return handle ? shorten(`@${decodeURIComponent(handle).replace(/^@/, "")}`, 40) : "";
    }
  } catch {
    return shorten(socialFallback(platform, trimmed), 40);
  }
  return shorten(socialFallback(platform, trimmed), 40);
}

function socialFallback(platform: string, value: string) {
  const looksLikeUrl = /^https?:\/\//i.test(value) || /^(www\.)?(instagram\.com|facebook\.com|fb\.com)(\/|$)/i.test(value);
  const handle = platform === "Instagram" && !value.startsWith("@") && !looksLikeUrl ? `@${value}` : value;
  return platform === "Facebook" && !value.startsWith("@") && !looksLikeUrl ? `@${value}` : handle;
}

function shorten(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}
