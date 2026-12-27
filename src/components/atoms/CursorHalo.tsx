import type { RefObject } from "react";

export interface CursorHaloProps {
  haloRef: RefObject<HTMLDivElement | null>;
  progressRef: RefObject<SVGCircleElement | null>;
}

export function CursorHalo({ haloRef, progressRef }: CursorHaloProps) {
  return (
    <div ref={haloRef} className="cursor-halo" aria-hidden="true">
      <svg viewBox="0 0 46 46">
        <circle className="halo-track" cx="23" cy="23" r="20" />
        <circle ref={progressRef} className="halo-progress" cx="23" cy="23" r="20" />
      </svg>
      <div className="halo-core" />
    </div>
  );
}
