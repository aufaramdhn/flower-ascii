export interface SegmentedTabProps {
  id: string;
  label: string;
  selected: boolean;
  disabled?: boolean;
  disabledTooltip?: string;
  onSelect: () => void;
}

export function SegmentedTab({
  id,
  label,
  selected,
  disabled = false,
  disabledTooltip,
  onSelect,
}: SegmentedTabProps) {
  return (
    <div className="dock-tab-wrap">
      <button
        id={id}
        type="button"
        role="tab"
        className="dock-tab"
        aria-selected={selected}
        disabled={disabled}
        onClick={onSelect}
      >
        <span className="dock-tab-dot" aria-hidden="true" />
        {label}
      </button>
      {disabled && disabledTooltip ? (
        <span className="tooltip" role="tooltip">
          {disabledTooltip}
        </span>
      ) : null}
    </div>
  );
}
