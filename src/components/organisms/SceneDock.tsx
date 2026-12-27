import { SegmentedTab } from "@/components/atoms/SegmentedTab";
import type { SpecimenId, SpecimenMeta } from "@/features/botanical/data/specimens";

export interface SceneDockProps {
  specimens: SpecimenMeta[];
  activeId: SpecimenId;
  onSelect: (id: SpecimenId) => void;
}

export function SceneDock({ specimens, activeId, onSelect }: SceneDockProps) {
  return (
    <nav className="scene-dock" role="tablist" aria-label="Botanical specimens">
      {specimens.map((spec) => (
        <SegmentedTab
          key={spec.id}
          id={`tab-${spec.id}`}
          label={spec.title}
          selected={spec.id === activeId}
          disabled={!spec.enabled}
          disabledTooltip={spec.disabledTooltip}
          onSelect={() => onSelect(spec.id)}
        />
      ))}
    </nav>
  );
}
