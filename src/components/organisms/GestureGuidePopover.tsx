import { useEffect, useRef, type RefObject } from "react";
import { IconClose } from "@/components/atoms/Icons";

export interface GestureGuidePopoverProps {
  open: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: (restoreFocus: boolean) => void;
}

const GESTURES = [
  { label: "Wind & cursor light", key: "Hover" },
  { label: "Bloom light pulse", key: "Tap" },
  { label: "Glass shard shatter", key: "Hold / Space" },
  { label: "Orbit 360 degrees", key: "Drag" },
  { label: "Inspect ASCII edges", key: "Scroll" },
] as const;

export function GestureGuidePopover({ open, triggerRef, onClose }: GestureGuidePopoverProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(true);
    };
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        onClose(false);
      }
    };

    window.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open, onClose, triggerRef]);

  return (
    <aside
      ref={panelRef}
      id="guide-popover"
      className="popover"
      role="dialog"
      aria-modal="false"
      aria-labelledby="popover-title"
      hidden={!open}
    >
      <div className="popover-head">
        <h2 className="popover-title" id="popover-title">
          Interactions
        </h2>
        <button
          ref={closeBtnRef}
          type="button"
          className="popover-close"
          aria-label="Close interaction guide"
          onClick={() => onClose(true)}
        >
          <IconClose />
        </button>
      </div>

      <ul className="gesture-list">
        {GESTURES.map((item) => (
          <li key={item.key} className="gesture-row">
            <span>{item.label}</span>
            <span className="gesture-key">{item.key}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
