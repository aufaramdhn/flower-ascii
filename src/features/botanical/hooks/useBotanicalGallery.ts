import { useCallback, useEffect, useRef, useState } from "react";
import {
  SPECIMENS,
  type GalleryStatus,
  type LightingMood,
  type RenderMode,
  type SpecimenId,
} from "@/features/botanical/data/specimens";
import {
  createInitialGesture,
  transitionGesture,
  type GestureContext,
} from "@/features/botanical/domain/gestureMachine";
import { BotanicalEngine } from "@/features/botanical/engine/BotanicalEngine";
import { MOTION } from "@/lib/motion";

export function useBotanicalGallery() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<SVGCircleElement | null>(null);
  const guideBtnRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<BotanicalEngine | null>(null);
  const gestureRef = useRef<GestureContext>(createInitialGesture());
  const holdTimerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const shatterToggleRef = useRef(false);

  const [activeId, setActiveId] = useState<SpecimenId>("pastel");
  const [mode, setMode] = useState<RenderMode>("ascii");
  const [mood, setMood] = useState<LightingMood>("midnight");
  const [shatterActive, setShatterActive] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [zoom, setZoom] = useState<number>(MOTION.DEFAULT_ZOOM);
  const [interacted, setInteracted] = useState(false);
  const [status, setStatus] = useState<GalleryStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [retryToken, setRetryToken] = useState(0);
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [calmOverride, setCalmOverride] = useState<boolean | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const calmMode = calmOverride ?? osReducedMotion;

  const activeSpecimen = SPECIMENS.find((s) => s.id === activeId) ?? SPECIMENS[0];

  // Sync root data attributes for centralized CSS tokens & mode icon swap
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.specimen = activeId;
    root.dataset.mode = mode;
    root.dataset.mood = mood;
  }, [activeId, mode, mood]);

  // Detect pointer precision and prefers-reduced-motion
  useEffect(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    setOsReducedMotion(reducedQuery.matches);
    setFinePointer(pointerQuery.matches);

    const onReducedChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    reducedQuery.addEventListener("change", onReducedChange);
    return () => reducedQuery.removeEventListener("change", onReducedChange);
  }, []);

  // Initialize Three.js 3-Pass GPU engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setStatus("loading");
    setErrorMessage(undefined);

    let engine: BotanicalEngine | null = null;
    try {
      engine = new BotanicalEngine(canvas, {
        onZoomChange: (nextZoom) => setZoom(nextZoom),
      });
      engine.setRenderMode(mode);
      engine.setMood(mood);
      engine.setCalmMode(calmMode);
      engineRef.current = engine;
      setStatus("ready");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "WebGL initialization failed.");
      setStatus("error");
      return;
    }

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      engineRef.current?.resize(rect.width, rect.height);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      engine?.dispose();
      engineRef.current = null;
    };
    // Intentionally re-init only on explicit retryToken
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryToken]);

  useEffect(() => {
    engineRef.current?.setRenderMode(mode);
  }, [mode]);

  useEffect(() => {
    engineRef.current?.setMood(mood);
  }, [mood]);

  useEffect(() => {
    engineRef.current?.setCalmMode(calmMode);
  }, [calmMode]);

  // Attach anti-conflict gesture controller to canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const setRingProgress = (frac: number) => {
      if (progressRef.current) {
        const clamped = Math.max(0, Math.min(1, frac));
        progressRef.current.style.strokeDashoffset = String(
          MOTION.RING_CIRCUMFERENCE * (1 - clamped)
        );
      }
    };

    const clearHoldTimers = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
        holdRafRef.current = null;
      }
    };

    const onPointerEnter = (e: PointerEvent) => {
      engineRef.current?.updatePointer(e.clientX, e.clientY, true);
      if (finePointer) haloRef.current?.classList.add("is-visible");
    };

    const onPointerLeave = () => {
      engineRef.current?.updatePointer(0, 0, false);
      haloRef.current?.classList.remove("is-visible");
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      canvas.setPointerCapture(e.pointerId);
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      engineRef.current?.updatePointer(e.clientX, e.clientY, true);

      const startMs = performance.now();
      const res = transitionGesture(gestureRef.current, {
        type: "POINTER_DOWN",
        x: e.clientX,
        y: e.clientY,
        nowMs: startMs,
      });
      gestureRef.current = res.next;

      clearHoldTimers();
      const animateRing = () => {
        if (gestureRef.current.state !== "POINTER_PENDING") return;
        const frac = (performance.now() - startMs) / MOTION.HOLD_DELAY_MS;
        setRingProgress(frac);
        if (frac < 1) {
          holdRafRef.current = requestAnimationFrame(animateRing);
        }
      };
      holdRafRef.current = requestAnimationFrame(animateRing);

      holdTimerRef.current = window.setTimeout(() => {
        const holdRes = transitionGesture(gestureRef.current, {
          type: "HOLD_TIMER",
          nowMs: performance.now(),
        });
        gestureRef.current = holdRes.next;
        if (holdRes.emitted === "SHATTER_START") {
          setInteracted(true);
          setRingProgress(1);
          engineRef.current?.setShatter(true);
        }
      }, MOTION.HOLD_DELAY_MS);
    };

    const onPointerMove = (e: PointerEvent) => {
      engineRef.current?.updatePointer(e.clientX, e.clientY, true);
      if (finePointer && haloRef.current) {
        haloRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        haloRef.current.classList.add("is-visible");
      }

      const moveRes = transitionGesture(gestureRef.current, {
        type: "POINTER_MOVE",
        x: e.clientX,
        y: e.clientY,
      });
      gestureRef.current = moveRes.next;

      if (moveRes.emitted === "CANCEL_HOLD_TIMER") {
        clearHoldTimers();
        setRingProgress(0);
        setInteracted(true);
        canvas.classList.add("is-dragging");
        engineRef.current?.setDragging(true);
      }

      if (gestureRef.current.state === "ORBIT_DRAG") {
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        engineRef.current?.orbitBy(dx, dy);
      }
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      clearHoldTimers();
      const upRes = transitionGesture(gestureRef.current, {
        type: "POINTER_UP",
        nowMs: performance.now(),
      });
      gestureRef.current = upRes.next;

      if (upRes.emitted === "TAP_PULSE") {
        setInteracted(true);
        engineRef.current?.triggerPulse(e.clientX, e.clientY);
      } else if (upRes.emitted === "SHATTER_END") {
        engineRef.current?.setShatter(shatterToggleRef.current);
      }

      setRingProgress(shatterToggleRef.current ? 1 : 0);
      canvas.classList.remove("is-dragging");
      engineRef.current?.setDragging(false);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setInteracted(true);
      engineRef.current?.zoomBy(e.deltaY);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && document.activeElement === document.body && !e.repeat) {
        e.preventDefault();
        const kRes = transitionGesture(gestureRef.current, { type: "SPACE_DOWN" });
        gestureRef.current = kRes.next;
        if (kRes.emitted === "SHATTER_START") {
          setInteracted(true);
          setRingProgress(1);
          engineRef.current?.setShatter(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        const kRes = transitionGesture(gestureRef.current, { type: "SPACE_UP" });
        gestureRef.current = kRes.next;
        if (kRes.emitted === "SHATTER_END") {
          engineRef.current?.setShatter(shatterToggleRef.current);
          setRingProgress(shatterToggleRef.current ? 1 : 0);
        }
      }
    };

    canvas.addEventListener("pointerenter", onPointerEnter);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      clearHoldTimers();
      canvas.removeEventListener("pointerenter", onPointerEnter);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [finePointer]);

  const toggleMode = useCallback(() => {
    setMode((prev) => (prev === "ascii" ? "points" : "ascii"));
  }, []);

  const toggleMood = useCallback(() => {
    setMood((prev) => (prev === "midnight" ? "dusk" : "midnight"));
  }, []);

  const toggleShatter = useCallback(() => {
    setShatterActive((prev) => {
      const next = !prev;
      shatterToggleRef.current = next;
      engineRef.current?.setShatter(next);
      setInteracted(true);
      return next;
    });
  }, []);

  const replayEntrance = useCallback(() => {
    shatterToggleRef.current = false;
    setShatterActive(false);
    engineRef.current?.replayEntrance();
    setInteracted(true);
  }, []);

  const resetCamera = useCallback(() => {
    shatterToggleRef.current = false;
    setShatterActive(false);
    engineRef.current?.resetCamera();
  }, []);

  const closeGuide = useCallback((restoreFocus: boolean) => {
    setGuideOpen(false);
    if (restoreFocus) guideBtnRef.current?.focus();
  }, []);

  const selectSpecimen = useCallback((id: SpecimenId) => {
    const spec = SPECIMENS.find((s) => s.id === id);
    if (spec?.enabled) {
      shatterToggleRef.current = false;
      setShatterActive(false);
      setActiveId(id);
      engineRef.current?.setSpecimen(id);
      setInteracted(true);
    }
  }, []);

  const toggleCalmMode = useCallback(() => {
    setCalmOverride((prev) => !(prev ?? osReducedMotion));
  }, [osReducedMotion]);

  const retryRender = useCallback(() => {
    setRetryToken((n) => n + 1);
  }, []);

  return {
    canvasRef,
    haloRef,
    progressRef,
    guideBtnRef,
    specimens: SPECIMENS,
    activeSpecimen,
    activeId,
    mode,
    mood,
    shatterActive,
    guideOpen,
    zoom,
    interacted,
    status,
    errorMessage,
    osReducedMotion,
    calmMode,
    finePointer,
    toggleMode,
    toggleMood,
    toggleShatter,
    toggleCalmMode,
    replayEntrance,
    resetCamera,
    toggleGuide: () => setGuideOpen((o) => !o),
    closeGuide,
    selectSpecimen,
    retryRender,
  };
}
