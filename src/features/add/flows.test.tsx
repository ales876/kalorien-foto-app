import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { db } from "../../lib/db";
import { primeIndex } from "../../lib/localFoods";
import { BarcodeFlow } from "./BarcodeFlow";
import { PhotoFlow } from "./PhotoFlow";

const CODE = "4000000000001";
const vision = vi.hoisted(() => ({
  analyzePhoto: vi.fn(),
  downscaleToBase64: vi.fn(() => Promise.resolve("bild")),
}));
vi.mock("../../lib/vision", () => vision);
vi.mock("html5-qrcode", () => ({
  Html5QrcodeSupportedFormats: {},
  Html5Qrcode: class {
    start(_camera: unknown, _config: unknown, found: (code: string) => void) {
      setTimeout(() => found(CODE), 0);
      return Promise.resolve();
    }
    stop() {
      return Promise.resolve();
    }
    clear() {}
  },
}));

beforeEach(async () => {
  primeIndex([]);
  await db.entries.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("legt ein unbekanntes Produkt an und kennt es beim nächsten Scan", async () => {
  const onSaved = vi.fn();
  render(<BarcodeFlow date="2026-12-25" onSaved={onSaved} />);
  fireEvent.click(await screen.findByText("Selbst anlegen"));
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Hofladen-Müsli" },
  });
  fireEvent.change(screen.getByLabelText("kcal"), { target: { value: "410" } });
  fireEvent.click(screen.getByText("Weiter"));
  fireEvent.click(await screen.findByText(/hinzufügen/));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((await db.entries.toArray())[0]?.barcode).toBe(CODE);

  cleanup();
  render(<BarcodeFlow date="2026-12-25" onSaved={onSaved} />);
  expect(await screen.findByText("Hofladen-Müsli")).toBeInTheDocument();
});

it("behält das Foto nach einem Fehler für einen zweiten Versuch", async () => {
  Object.assign(URL, {
    createObjectURL: () => "blob:foto",
    revokeObjectURL: () => undefined,
  });
  vision.analyzePhoto
    .mockRejectedValueOnce(new Error("Keine Verbindung"))
    .mockResolvedValueOnce({
      notes: "",
      candidates: [
        {
          name: "Pasta",
          kcalPer100g: 150,
          proteinPer100g: 5,
          carbsPer100g: 30,
          fatPer100g: 1,
          suggestedGrams: 300,
          source: "photo",
        },
      ],
    });
  const { container } = render(
    <PhotoFlow apiKey="test" date="2026-12-25" onSaved={() => undefined} />,
  );
  const input = container.querySelector("input");
  if (!input) throw new Error("Dateifeld fehlt");
  const file = new File(["x"], "teller.jpg", { type: "image/jpeg" });
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  fireEvent.click(await screen.findByText("Nochmal versuchen"));
  expect(await screen.findByText("Pasta")).toBeInTheDocument();
  expect(vision.analyzePhoto).toHaveBeenCalledTimes(2);
});
