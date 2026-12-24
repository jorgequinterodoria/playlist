import { expect, test } from "@playwright/test";

function createSilentWav() {
  const sampleRate = 8_000;
  const samples = sampleRate / 10;
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

const SILENT_WAV = createSilentWav();
const PREVIEW_URL = "/preview.wav";

const TRACKS = [
  {
    id: 1,
    title: "Canción Explícita",
    artist: "Artista Uno",
    album: "Álbum Uno",
    artwork: "",
    preview: PREVIEW_URL,
    explicit: true,
  },
  {
    id: 2,
    title: "Canción Limpia",
    artist: "Artista Dos",
    album: "",
    artwork: "",
    preview: PREVIEW_URL,
    explicit: false,
  },
];

test.describe("preview de audio en la búsqueda", () => {
  test("reproduce una vista previa a la vez, marca E y se detiene al elegir canción", async ({ page }) => {
    const slug = process.env.E2E_EVENT_SLUG;
    test.skip(!slug, "Configura E2E_EVENT_SLUG para probar un evento público real");

    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        window.setTimeout(() => this.dispatchEvent(new Event("playing")), 0);
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {};
    });
    await page.route(/\/api\/search\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tracks: TRACKS }),
      });
    });
    await page.route("**/preview.wav", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: SILENT_WAV,
      });
    });

    await page.goto(`/e/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.getByLabel("Buscar canciones").fill("canción");

    await expect(page.getByRole("button", { name: "Elegir Canción Explícita de Artista Uno" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Contenido explícito" })).toHaveCount(1);

    await page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" }).click();
    await expect(page.getByRole("button", { name: "Pausar vista previa de Canción Explícita" })).toBeVisible();

    await page.getByRole("button", { name: "Pausar vista previa de Canción Explícita" }).click();
    await expect(page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" })).toBeVisible();

    await page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" }).click();
    await page.getByRole("button", { name: "Reproducir vista previa de Canción Limpia" }).click();
    await expect(page.getByRole("button", { name: "Pausar vista previa de Canción Limpia" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" })).toBeVisible();

    await page.getByRole("button", { name: "Elegir Canción Explícita de Artista Uno" }).click();
    await expect(page.locator("#request-title")).toHaveValue("Canción Explícita");
    await expect(page.getByRole("button", { name: /vista previa de Canción/ })).toHaveCount(0);
  });

  test("muestra un error accesible cuando la vista previa no se puede reproducir", async ({ page }) => {
    const slug = process.env.E2E_EVENT_SLUG;
    test.skip(!slug, "Configura E2E_EVENT_SLUG para probar un evento público real");

    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = function () {
        return Promise.reject(new DOMException("blocked", "NotAllowedError"));
      };
      HTMLMediaElement.prototype.pause = function () {};
    });
    await page.route(/\/api\/search\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tracks: TRACKS }),
      });
    });
    await page.route("**/preview.wav", async (route) => {
      await route.fulfill({ status: 200, contentType: "audio/wav", body: SILENT_WAV });
    });

    await page.goto(`/e/${slug}`);
    await page.getByLabel("Buscar canciones").fill("canción");
    await page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "No se pudo reproducir la vista previa" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reproducir vista previa de Canción Explícita" })).toBeVisible();
  });
});
