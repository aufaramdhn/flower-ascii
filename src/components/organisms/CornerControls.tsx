import type { RefObject } from "react";
import { IconButton } from "@/components/atoms/IconButton";
import {
  IconAscii,
  IconHelp,
  IconPoints,
  IconReplay,
  IconReset,
  IconShatter,
  IconSun,
} from "@/components/atoms/Icons";
import type { LightingMood, RenderMode } from "@/features/botanical/data/specimens";

export interface CornerControlsProps {
  mode: RenderMode;
  mood: LightingMood;
  shatterActive: boolean;
  guideOpen: boolean;
  guideBtnRef: RefObject<HTMLButtonElement | null>;
  onToggleMode: () => void;
  onToggleMood: () => void;
  onToggleShatter: () => void;
  onReplayEntrance: () => void;
  onResetCamera: () => void;
  onToggleGuide: () => void;
}

export function CornerControls({
  mode,
  mood,
  shatterActive,
  guideOpen,
  guideBtnRef,
  onToggleMode,
  onToggleMood,
  onToggleShatter,
  onReplayEntrance,
  onResetCamera,
  onToggleGuide,
}: CornerControlsProps) {
  const isAscii = mode === "ascii";
  const isDusk = mood === "dusk";

  return (
    <div className="control-strip" role="toolbar" aria-label="Gallery controls">
      <IconButton
        id="btn-mode"
        tooltip="Switch ASCII / Crystal"
        label={isAscii ? "ASCII" : "Crystal"}
        aria-pressed={isAscii}
        aria-label="Toggle ASCII or Crystal mode"
        onClick={onToggleMode}
      >
        <IconAscii />
        <IconPoints />
      </IconButton>

      <IconButton
        id="btn-mood"
        tooltip="Midnight / Golden Dusk"
        aria-pressed={isDusk}
        aria-label="Toggle Midnight or Golden Dusk lighting"
        onClick={onToggleMood}
      >
        <IconSun />
      </IconButton>

      <IconButton
        id="btn-shatter"
        tooltip="Shatter / Reassemble"
        aria-pressed={shatterActive}
        aria-label="Toggle glass shard shatter effect"
        onClick={onToggleShatter}
      >
        <IconShatter />
      </IconButton>

      <IconButton
        id="btn-replay"
        tooltip="Replay bloom"
        aria-label="Replay entrance animation"
        onClick={onReplayEntrance}
      >
        <IconReplay />
      </IconButton>

      <IconButton
        id="btn-reset"
        tooltip="Reset view"
        aria-label="Reset camera view"
        onClick={onResetCamera}
      >
        <IconReset />
      </IconButton>

      <div className="ctrl-item">
        <button
          ref={guideBtnRef}
          id="btn-guide"
          type="button"
          className="icon-btn"
          aria-expanded={guideOpen}
          aria-controls="guide-popover"
          aria-label="Open interaction guide"
          onClick={onToggleGuide}
        >
          <IconHelp />
        </button>
        <span className="tooltip" role="tooltip">
          Guide
        </span>
      </div>
    </div>
  );
}
