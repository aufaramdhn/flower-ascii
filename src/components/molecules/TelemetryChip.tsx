import type { RenderMode } from "@/features/botanical/data/specimens";

export interface TelemetryChipProps {
  mode: RenderMode;
  zoom: number;
}

export function TelemetryChip({ mode, zoom }: TelemetryChipProps) {
  return (
    <div className="telemetry-chip" aria-hidden="true">
      <span className="telemetry-dot" />
      <span>{mode === "ascii" ? "ASCII" : "Crystal"}</span>
      <span>/</span>
      <span>{zoom.toFixed(2)}x</span>
    </div>
  );
}
