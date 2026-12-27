import { CursorHalo } from "@/components/atoms/CursorHalo";
import { SpecimenHeader } from "@/components/molecules/SpecimenHeader";
import { StatusOverlay } from "@/components/molecules/StatusOverlay";
import { TelemetryChip } from "@/components/molecules/TelemetryChip";
import { CornerControls } from "@/components/organisms/CornerControls";
import { GestureGuidePopover } from "@/components/organisms/GestureGuidePopover";
import { SceneDock } from "@/components/organisms/SceneDock";
import { GalleryLayout } from "@/components/templates/GalleryLayout";
import { useBotanicalGallery } from "@/features/botanical/hooks/useBotanicalGallery";

export function GalleryPage() {
  const g = useBotanicalGallery();

  return (
    <GalleryLayout
      hasCustomCursor={g.finePointer}
      canvas={
        <canvas
          ref={g.canvasRef}
          className="botanical-canvas"
          aria-label={`Interactive 3D ${g.activeSpecimen.title} ASCII and Crystal sculpture`}
        />
      }
      header={
        <SpecimenHeader
          title={g.activeSpecimen.title}
          latin={g.activeSpecimen.latin}
          hint={g.activeSpecimen.hint}
          quiet={g.interacted}
        />
      }
      telemetry={<TelemetryChip mode={g.mode} zoom={g.zoom} />}
      calmBadge={g.calmMode ? <div className="calm-badge" role="status">Calm motion active</div> : undefined}
      dock={<SceneDock specimens={g.specimens} activeId={g.activeId} onSelect={g.selectSpecimen} />}
      controls={
        <CornerControls
          mode={g.mode}
          mood={g.mood}
          shatterActive={g.shatterActive}
          guideOpen={g.guideOpen}
          guideBtnRef={g.guideBtnRef}
          onToggleMode={g.toggleMode}
          onToggleMood={g.toggleMood}
          onToggleShatter={g.toggleShatter}
          onResetCamera={g.resetCamera}
          onToggleGuide={g.toggleGuide}
        />
      }
      popover={
        <GestureGuidePopover open={g.guideOpen} triggerRef={g.guideBtnRef} onClose={g.closeGuide} />
      }
      overlay={
        g.status !== "ready" ? (
          <StatusOverlay status={g.status} errorMessage={g.errorMessage} onRetry={g.retryRender} />
        ) : undefined
      }
      cursor={<CursorHalo haloRef={g.haloRef} progressRef={g.progressRef} />}
    />
  );
}
