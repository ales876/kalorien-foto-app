import type { ReactNode } from "react";

/** Farbiger Kopf eines Bereichs mit Titel. Läuft über die volle Breite
 *  und trägt, was in diesem Bereich zuerst zählt. */
export function Hero({
  area,
  title,
  children,
}: {
  area: "reports" | "more";
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className={`hero hero-${area}`}>
      <h1 className="hero-title">{title}</h1>
      {children}
    </header>
  );
}
