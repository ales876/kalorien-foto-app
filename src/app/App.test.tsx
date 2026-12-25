import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";

const pause = (ms = 200) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T22:00:00"));
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open() {
  render(
    <MemoryRouter initialEntries={["/heute"]}>
      <App />
    </MemoryRouter>,
  );
  await pause();
}

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const selected = () =>
  document
    .querySelector('.week-day[aria-pressed="true"]')
    ?.getAttribute("aria-label");

async function comeBackAt(time: string) {
  vi.setSystemTime(new Date(time));
  fireEvent(document, new Event("visibilitychange"));
  await pause();
}

it("zeigt am nächsten Morgen den neuen Tag, auch nach einem Rückblick", async () => {
  await open();
  expect(title()).toBe("Heute");
  fireEvent.click(screen.getByLabelText("24.12.2026"));
  expect(title()).toBe("Gestern");

  await comeBackAt("2026-12-26T07:30:00");
  expect(title()).toBe("Heute");
  expect(selected()).toBe("26.12.2026");
});

it("wechselt den Tag nicht, während gerade erfasst wird", async () => {
  await open();
  fireEvent.click(screen.getByLabelText("Eintrag hinzufügen"));
  await comeBackAt("2026-12-26T00:01:00");
  expect(title()).toBe("Gestern");
  expect(screen.getByText("für gestern")).toBeInTheDocument();
});

it("führt mit einem Tipp auf Heute zurück", async () => {
  await open();
  fireEvent.click(screen.getByLabelText("23.12.2026"));
  expect(title()).toBe("Mittwoch");
  fireEvent.click(screen.getByRole("link", { name: "Heute" }));
  await pause();
  expect(title()).toBe("Heute");
});
