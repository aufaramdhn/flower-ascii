# Design Spec: Midnight Botanical

- **Last Updated**: 2026-12-27
- **Related PRD**: [prd.md](./prd.md)
- **Related System Design**: [system-design.md](./system-design.md)
- **Express Preview**: [preview.html](./design/preview.html)

## 1. Visual Identity & Aesthetic Principles
- **Konsep Utama**: Ruang pameran botani malam (*digital conservatory*). Kanvas obsidian gelap memberi panggung penuh bagi pendaran partikel dan karakter ASCII bunga prosedural; antarmuka berada tipis di tepi layar agar karya selalu menjadi pusat perhatian.
- **Tipografi Disengaja (Anti-Slop)**:
  - Display & Judul Spesimen: `Cormorant Garamond` (sentence case, nama Latin miring halus untuk karakter katalog botani).
  - Kontrol, Kode Glyph, & Telemetry: `IBM Plex Mono` (`tabular-nums` pada angka zoom dan status).
  - Menghindari font default generik (`Inter`/`Roboto`), label `ALL-CAPS` berlebihan di atas heading, serta pemisah karakter klise.
- **Penekanan di Satu Tempat**: Hanya bunga 3D bercahaya dan kupu-kupu yang membawa saturasi warna kuat. Seluruh bingkai HUD memakai transparansi kaca netral gelap dengan garis batas tipis.

## 2. Sitemap / Screen Inventory
| Screen ID | Route / View | Layout Template | Auth | Primary PRD Ref |
| :--- | :--- | :--- | :--- | :--- |
| SCR-01 | Interactive Gallery (`Glass Rose` / `Dusk Daisies` / `Lily Bouquet`) | `GalleryLayout` (Full-bleed `100svh`) | Public | FR-01 sampai FR-06 |
| SCR-01a | Gesture Guide & Prototype States Popover | Floating frosted panel (anchored) | Public | FR-06 |

## 3. Centralized Design Tokens
Seluruh warna, tipografi, radius, dan urutan layer dikelola di satu file token (`styles/tokens.css`, dan dicerminkan di blok `:root` pada `docs/design/preview.html`). Tidak boleh ada kode warna hex hardcoded di dalam komponen.

### Colors
| Token Name | Midnight Value | Golden Dusk Value | Role |
| :--- | :--- | :--- | :--- |
| `--color-bg-canvas` | `#050608` | `#0C0907` | Latar kanvas pameran |
| `--color-bg-surface` | `rgba(14, 16, 22, 0.72)` | `rgba(26, 20, 14, 0.72)` | Permukaan dock & kontrol kaca |
| `--color-bg-elevated` | `rgba(22, 26, 36, 0.90)` | `rgba(38, 29, 20, 0.92)` | Popover panduan & overlay state |
| `--color-text-primary` | `#F3EFEA` | `#F7EFE2` | Judul spesimen & teks utama |
| `--color-text-secondary` | `#B9B2A8` | `#CCBFA9` | Nama Latin & keterangan singkat |
| `--color-text-muted` | `#7C766E` | `#918470` | Petunjuk halus & label sekunder |
| `--color-border-subtle` | `rgba(243, 239, 234, 0.12)` | `rgba(247, 239, 226, 0.14)` | Garis tepi panel kaca |
| `--color-border-strong` | `rgba(243, 239, 234, 0.28)` | `rgba(247, 239, 226, 0.30)` | Garis fokus & kontrol aktif |
| `--color-accent-rose` | `#F4729B` | `#F4729B` | Aksen spesimen `Glass Rose` |
| `--color-accent-dusk` | `#E8B866` | `#F2BE63` | Aksen spesimen `Dusk Daisies` |
| `--color-accent-lily` | `#68B8FF` | `#7CC4FF` | Aksen kupu-kupu & `Lily Bouquet` |
| `--color-status-danger` | `#E56B6F` | `#E56B6F` | Status `Error` WebGL |

### Radii & Concentric Border Geometry
- Outer floating dock & control group: `--radius-dock: 16px`, `--border-hairline: 1px`, `--space-dock-pad: 4px`.
- Inner tab & button radius: `calc(var(--radius-dock) - var(--border-hairline) - var(--space-dock-pad))` = `11px` (pusat lengkungan konsentris sempurna).
- Popover panel: `--radius-popover: 16px` dengan padding `16px` dan kartu tombol di dalamnya memakai `--radius-md: 10px`.
- Circular cursor halo & progress ring: `50%` (dikecualikan dari pengurangan konsentris sesuai aturan `ui-craft`).

### Z-Index Scale
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--z-canvas` | `0` | Kanvas WebGL / 3D full-bleed |
| `--z-hud` | `10` | Header, dock bawah, dan tombol sudut |
| `--z-popover` | `20` | Popover panduan gestur & state |
| `--z-tooltip` | `30` | Tooltip kustom aksesibel |
| `--z-overlay` | `40` | Overlay `Loading` & `Error` |
| `--z-cursor` | `50` | Cincin halo kursor & indikator *hold-to-shatter* |

## 4. Atomic Component Inventory
| Layer | Component | Variants / Sizes / States | Used In |
| :--- | :--- | :--- | :--- |
| Atom | `IconButton` | `ghost` / `active` / `accent`, `md` (desktop 38px, mobile 44px), `default/hover/active/focus-visible/disabled` | `CornerControls` |
| Atom | `SegmentedTab` | `default` / `active` (dengan aksen spesimen), `focus-visible` | `SceneDock` |
| Atom | `Tooltip` | Kustom CSS/ARIA (tanpa atribut native `title=""`), posisi `top` / `left` / `bottom` | `CornerControls` |
| Atom | `CursorHalo` | `idle`, `hover`, `holding` (ring progres SVG), `hidden` (touch device) | `GalleryLayout` |
| Molecule | `SpecimenHeader` | Judul editorial, nama Latin miring, petunjuk singkat yang memudar halus | `GalleryLayout` |
| Molecule | `StatusOverlay` | `loading` (shimmer ring), `error` (pesan + tombol `Retry`) | `GalleryLayout` |
| Organism | `SceneDock` | Baris tunggal (`flex-nowrap overflow-x-auto`) maks `calc(100vw - 2rem)` dengan 3 tab spesimen | `GalleryLayout` |
| Organism | `CornerControls` | Grup kontrol cepat: `ASCII/Points`, `Mood`, `Shatter`, `Reset`, `Guide` | `GalleryLayout` |
| Organism | `GestureGuidePopover` | Daftar gestur + tombol tutup (`Esc` & klik luar mengembalikan fokus) | `GalleryLayout` |
| Template | `GalleryLayout` | Kanvas penuh `100svh` dengan slot `canvas`, `header`, `controls`, `dock`, `overlay` | `GalleryPage` |

## 5. Screen States (4 Mandatory UI States)
| Screen ID | Loading | Error | Empty / Reduced Motion | Ready |
| :--- | :--- | :--- | :--- | :--- |
| SCR-01 | Overlay gelap transparan dengan cincin botani berputar dan teks "Preparing botanical specimen..." | Kartu kaca `ErrorState` dengan penjelasan WebGL tidak tersedia dan tombol `Retry render` | Mode `Reduced Motion`: gerakan angin lembut, tanpa gelombang cepat dan tanpa *auto-shatter*, disertai indikator kecil `Calm motion` | Kanvas 3D interaktif penuh 60 FPS + HUD minimalis di tepi layar |

## 6. Responsive Layout Spec
| Breakpoint | Header Position | Quick Controls Position | Scene Dock | Touch Target Floor |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop (`1280px-1920px`)** | Kiri atas (`top: 28px`, `left: 32px`) | Kanan bawah (`bottom: 24px`, `right: 28px`) | Tengah bawah, 1 baris penuh tanpa scroll | `>= 38px` (hover pointer presisi) |
| **Tablet (`768px-1024px`)** | Kiri atas (`top: 20px`, `left: 24px`) | Kanan atas (`top: 20px`, `right: 24px`) | Tengah bawah, 1 baris (`max-width: calc(100vw - 2rem)`) | `>= 44x44px` |
| **Mobile (`375px-430px`)** | Kiri atas ringkas (`top: 16px`, `left: 16px`, teks diperkecil dengan `clamp()`) | Kanan atas compact strip (`top: 16px`, `right: 16px`) atau tepat di atas dock bila ruang sempit | Tengah bawah, `flex-nowrap overflow-x-auto` tanpa wrap clipping, `max-width: calc(100vw - 2rem)` | `>= 44x44px` |

## 7. Express Mode Preview Verification Checklist
Sebelum lanjut ke implementasi React + Three.js GLSL, [preview.html](./design/preview.html) wajib diverifikasi secara visual pada:
- **Desktop (`1440x900`)**: ketiga spesimen tampil bercahaya, mood `Golden Dusk` dan kupu-kupu biru di `Lily Bouquet` jelas, toggle `ASCII`/`Points` berfungsi, serta popover `Guide & States` menampilkan state `Loading` dan `Error` tanpa error konsol.
- **Tablet (`834x1194`)**: dock bawah tetap satu baris tanpa terpotong, kontrol dan judul memiliki jarak napas bersih, `scrollWidth <= innerWidth`.
- **Mobile (`390x844`)**: tidak ada tumpang tindih antara judul, kontrol, dan dock bawah; seluruh tombol mudah disentuh (`>= 44px`), dan nol horizontal overflow.
