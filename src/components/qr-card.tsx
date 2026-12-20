"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Download, FileImage, Link2 } from "lucide-react";

export function QrCard({ url }: { url: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copyError, setCopyError] = useState("");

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

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "requestlive-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyError("");
    } catch {
      setCopyError("No se pudo copiar. Selecciona y copia el enlace.");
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
        <QRCodeSVG ref={svgRef} value={url} size={172} level="H" includeMargin bgColor="#f7f7f3" />
        <QRCodeCanvas ref={canvasRef} value={url} size={600} level="H" includeMargin bgColor="#ffffff" className="hidden" />
      </div>
      <p className="mt-3 truncate rounded-xl bg-cloud px-3 py-2 text-center text-xs text-muted">{url}</p>
      {copyError && <p role="status" className="mt-2 text-center text-[10px] text-[#a14337]">{copyError}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button onClick={downloadPng} className="button-subtle justify-center text-xs"><Download size={14} /> PNG</button>
        <button onClick={downloadSvg} className="button-subtle justify-center text-xs"><FileImage size={14} /> SVG</button>
        <button onClick={copyLink} className="button-subtle justify-center text-xs"><Link2 size={14} /> Copiar</button>
      </div>
    </section>
  );
}
