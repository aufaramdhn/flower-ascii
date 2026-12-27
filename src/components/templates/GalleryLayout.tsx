import type { ReactNode } from "react";

export interface GalleryLayoutProps {
  hasCustomCursor: boolean;
  canvas: ReactNode;
  header: ReactNode;
  telemetry: ReactNode;
  calmBadge?: ReactNode;
  dock: ReactNode;
  controls: ReactNode;
  popover: ReactNode;
  overlay?: ReactNode;
  cursor: ReactNode;
}

export function GalleryLayout({
  hasCustomCursor,
  canvas,
  header,
  telemetry,
  calmBadge,
  dock,
  controls,
  popover,
  overlay,
  cursor,
}: GalleryLayoutProps) {
  return (
    <main className={`gallery-stage${hasCustomCursor ? " has-custom-cursor" : ""}`}>
      {canvas}
      {header}
      {telemetry}
      {calmBadge}
      {dock}
      {controls}
      {popover}
      {overlay}
      {cursor}
    </main>
  );
}
