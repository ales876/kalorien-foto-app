import { useEffect } from "react";

/** Nennt dem Dokument den gezeigten Bereich, damit die Kopffarbe hinter
 *  der Statusleiste weiterläuft, und zieht `theme-color` nach. Der Wert
 *  kommt aus den Tokens — Farben stehen so nur an einer Stelle. */
export function useAreaColor(pathname: string) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.area = pathname.split("/")[1] || "heute";

    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const color = getComputedStyle(root).backgroundColor;
      for (const meta of document.querySelectorAll<HTMLMetaElement>(
        'meta[name="theme-color"]',
      )) {
        if (window.matchMedia(meta.media).matches) meta.content = color;
      }
    };
    sync();
    dark.addEventListener("change", sync);
    return () => dark.removeEventListener("change", sync);
  }, [pathname]);
}
