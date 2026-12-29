# System Design: Midnight Botanical

- **Last Updated**: 2026-12-27
- **Related PRD**: [prd.md](./prd.md)
- **Delivery Phase**: Phase 1 Vertical Slice (`Glass Rose`), followed by Phase 2 (`Dusk Daisies`, `Lily Bouquet`)

## 1. Tech Stack & Key Choices
| Layer | Choice | Notes |
| :--- | :--- | :--- |
| UI & App Shell | Vite + React 19 + TypeScript | Ringan, strict type-safe, UI shell tipis |
| 3D & Shader Engine | Three.js WebGL2 + Custom GLSL + `EffectComposer` | 3-Pass GPU Pipeline pada 60 FPS tanpa titik bolong atau teks bertabrakan |
| Styling & Tokens | Tailwind CSS v4 + `src/styles/tokens.css` | Satu sumber kebenaran token warna, font, radius konsentris, dan z-index |
| Testing | Vitest + Browser Visual QA | Unit test untuk geometri/state machine gestur dan audit multi-viewport |

## 2. Dual Native GPU Rendering Architecture (1:1 Reference Match)
Menggantikan satu filter grid layar untuk ketiganya dengan dua native renderer GPU sesuai teknik asli masing-masing video referensi:

```mermaid
flowchart LR
  Rose["Engine A (Glass Rose 1:1 Video 3): 39k Object-Space Micro-Glyphs + Tangents"] --> Bloom["UnrealBloomPass + OutputPass (ACES Filmic)"]
  Bouquets["Engine B (Daisies & Lily, planned Tahap 2-3): High-Density Z-Buffered Splats + Self-Shadow"] --> AsciiPass["Optional Screen-Space Pass"]
  AsciiPass --> Bloom
  Bloom --> Screen["60 FPS Interactive Canvas"]
```

- **Engine A (`glassRoseGeometry.ts` + `glassGlyph.vert.glsl` / `glassGlyph.frag.glsl`)**: ~39.000 karakter micro-glyph ASCII menempel langsung di sepanjang kurva 3D 21 kelopak mawar mekar, batang, 2 daun berurat, dan shimmer air; mencakup morfing `Bud -> Full Bloom`, *petal-arc shatter*, refleksi cermin air, dan *bypass* `asciiPass` agar garis lengkung kelopak sehalus Video 3.
- **Engine B (`splatBuilder.ts` + `pixelSplat` + `pixelShadowPass.frag.glsl`)**: ~130.000 Z-buffered micro-pixel splats untuk `Dusk Daisies`, ~158.000 splats untuk `Lily Bouquet` (lily Stargazer berbintik, 8 mawar 17 kelopak, kertas origami satu cangkang, kupu-kupu biru Morpho), dan ~150.000 splats untuk `Pastel Bouquet` (lily putih-blush Casablanca, mawar putih *Rosa alba*, 9 kuncup tulip pink tertutup, kertas linen-krem & sage, pita sutra sampanye, dan kupu-kupu pearl-gold).

## 3. Anti-Conflict Gesture State Machine
Seluruh interaksi kursor, trackpad, dan sentuh melewati state machine deterministik murni (`src/features/botanical/domain/gestureMachine.ts`):

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> POINTER_PENDING: pointerdown (start timer)
  POINTER_PENDING --> ORBIT_DRAG: move > 6px (cancel hold)
  POINTER_PENDING --> TAP_PULSE: pointerup < 220ms
  POINTER_PENDING --> SHATTER_HOLD: stationary >= 250ms
  IDLE --> SHATTER_HOLD: keydown Space / HUD hold
  TAP_PULSE --> IDLE: emit bloom pulse wave
  ORBIT_DRAG --> IDLE: pointerup (inertia decay)
  SHATTER_HOLD --> REASSEMBLE: pointerup / keyup Space
  REASSEMBLE --> IDLE: uShatter springs back to 0
```

## 4. 6-Layer Hybrid Atomic Architecture
| Layer | Folder Path | Responsibility |
| :--- | :--- | :--- |
| 1. Core & Lib | `src/lib/` (`glyphAtlas.ts`, `motion.ts`) | Builder tekstur Atlas ASCII HiDPI dan konstanta timing/spring terpusat |
| 2. Domain & Math | `src/features/botanical/domain/` (`glassRoseGeometry.ts`, `gestureMachine.ts` + tests) | Geometri prosedural mawar kaca dengan atribut shard & state machine gestur murni |
| 3. Data & Engine | `src/features/botanical/data/specimens.ts`, `src/features/botanical/engine/` (`shaders/`, `BotanicalEngine.ts`) | Metadata spesimen, shader GLSL 3-Pass, dan controller `EffectComposer` WebGL |
| 4. Hooks & State | `src/features/botanical/hooks/useBotanicalGallery.ts` | Jembatan antara HUD React dan engine GPU tanpa re-render React per frame |
| 5. Atomic UI | `src/styles/`, `src/components/{atoms,molecules,organisms,templates}/` | `IconButton`, `SegmentedTab`, `CursorHalo`, `Icons`, `SpecimenHeader`, `StatusOverlay`, `TelemetryChip`, `SceneDock`, `CornerControls`, `GestureGuidePopover`, `GalleryLayout` |
| 6. Thin Page | `src/pages/GalleryPage.tsx` | Komposisi deklaratif tipis (`<= 45` baris) |

## 5. Phased Rollout
1. **Phase 1 (Done)**: Kunci kualitas visual masterpiece pada `Glass Rose` (*Rosa vitrea*) di React + Three.js 3-Pass GPU Pipeline.
2. **Phase 2 (Done)**: Tambahkan generator mesh prosedural solid depth-buffered untuk `Dusk Daisies` (pita anyaman emas, transisi *Golden Dusk*) dan `Lily Bouquet` (lily berbintik, mawar pastel, kertas bungkus lipat, dan kupu-kupu biru 3D interaktif) di atas engine 3-Pass yang sama.

## 6. Performance, Accessibility & Fallback Strategy
- **GPU-First Animation**: deformasi angin, ayunan, gelombang cahaya, pantulan air, dan shatter shard dieksekusi di vertex shader GLSL.
- **Adaptive DPR**: dibatasi pada `Math.min(window.devicePixelRatio, 2)`.
- **Resource Disposal**: seluruh `BufferGeometry`, `ShaderMaterial`, `CanvasTexture`, `EffectComposer`, dan `WebGLRenderer` dibersihkan saat unmount.
- **Fallback WebGL & Reduced Motion**: kegagalan konteks WebGL menampilkan `StatusOverlay` (`error`) dengan tombol `Retry`; `prefers-reduced-motion` meredam ayunan idle dan menonaktifkan guncangan.
