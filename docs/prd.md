# PRD: Midnight Botanical

- **Status**: Planned
- **Owner**: Product & Engineering
- **Mode**: Express Mode (Pre-Coding Blueprint)
- **Last Updated**: 2026-12-27

## 1. Problem & Goals
- **Problem**: Karya seni bunga 3D berbasis partikel dan karakter ASCII yang populer di media sosial umumnya hanya berupa video Python yang di-render statis. Pengunjung tidak dapat menyentuh, memutar sudut pandang, menguji pencahayaan, atau memicu efek pecah secara langsung di browser.
- **Goals**:
  - Menghadirkan galeri botani 3D interaktif yang berjalan mulus 60 FPS langsung di browser modern (desktop, tablet, dan mobile).
  - Menyatukan 3 karya prosedural berbeda (**Glass Rose**, **Dusk Daisies**, dan **Lily Bouquet**) dalam satu pengalaman layar penuh yang tenang dan artistik.
  - Menyediakan interaksi kursor dan sentuh yang intuitif tanpa konflik gestur antara memutar kamera, menyentuh angin, dan menahan untuk memecah bunga (*shatter*).

## 2. Target Users & Roles
| Role | Description | Key Permissions |
| :--- | :--- | :--- |
| Guest Visitor | Pengunjung galeri web (desktop mouse/trackpad, tablet, mobile touch) | Menjelajahi 3 scene, mengendalikan kamera 3D, memicu efek angin/cahaya/shatter, mengubah mode ASCII dan suasana cahaya |
| Reduced-Motion Visitor | Pengunjung dengan preferensi sistem `prefers-reduced-motion: reduce` | Menikmati ketiga karya dengan gerakan tenang, tanpa guncangan atau *auto-shatter* |

## 3. Scope & Non-Goals
### In Scope
- **3 spesimen bunga 3D prosedural**:
  1. **Glass Rose** (*Rosa vitrea*): mawar kaca berpendar dari karakter ASCII (`.:-=+*o#%@/\~`), batang, 2 daun, pantulan lantai air, siklus *assemble -> bloom -> shatter*, dan bara cahaya melayang.
  2. **Dusk Daisies** (*Bellis vespera*): buket 9 sampai 12 bunga daisy putih dengan pusat kuning phyllotaxis dan pita anyaman emas, animasi kuncup mekar organik, ayunan angin lembut, transisi cahaya *Midnight* ke *Golden Dusk*, serta serbuk sari melayang.
  3. **Lily Bouquet** (*Lilium noctis*): buket padat berisi lily pink berbintik, mawar pastel, kertas bungkus kerucut lipat, pita bawah, serta kupu-kupu biru 3D bercahaya yang terbang mengitari buket saat diam dan mengikuti kursor saat bergerak.
- **4 interaksi kursor dan sentuh anti-konflik**:
  - Angin dan riak partikel saat hover.
  - Cahaya kursor dinamis (dan kupu-kupu biru pengikut kursor di Lily Bouquet).
  - Klik/tap singkat untuk gelombang cahaya (*bloom pulse*), serta klik-tahan (`>= 250ms` atau tahan `Space`) untuk memecah bunga (*shatter*) dan melepas untuk menyatu kembali (*reassemble*).
  - Drag untuk orbit 360 derajat dan scroll/pinch untuk zoom sampai detail karakter ASCII terlihat jelas.
- **HUD galeri minimalis**: judul spesimen dan nama Latin, switcher scene satu baris, toggle mode `ASCII` vs `Points`, toggle mood cahaya `Midnight` vs `Golden Dusk`, tombol alternatif `Shatter` (ramah trackpad/mobile), tombol `Reset view`, serta popover panduan gestur yang aksesibel.
- **4 UI state wajib**: `Ready`, `Loading`, `Error` (fallback saat WebGL tidak tersedia atau gagal inisialisasi), dan `Reduced Motion` (mode tenang).

### Non-Goals (Out of Scope)
- Sistem akun pengguna, autentikasi, atau penyimpanan cloud.
- Backend API, database, atau panel CMS.
- Ekspor video MP4 atau rekaman GIF langsung dari aplikasi.
- Unggah model 3D eksternal (GLB/OBJ); seluruh geometri dibuat secara matematis/prosedural.
- Synthesizer audio atau musik latar (dapat dipertimbangkan di iterasi lanjutan).

## 4. Functional Requirements & User Flows
| ID | Requirement / Feature | Flow Summary | Status | Doc Link |
| :--- | :--- | :--- | :--- | :--- |
| FR-01 | Galeri 3 Spesimen Prosedural | Pengunjung membuka aplikasi -> `Glass Rose` langsung tampil -> berpindah mulus ke `Dusk Daisies` atau `Lily Bouquet` lewat dock bawah | Planned | [design-spec.md](./design-spec.md) |
| FR-02 | Hover Angin & Cahaya Dinamis | Kursor bergerak di atas kanvas -> partikel terdekat terdorong sesuai kecepatan angin -> sumber cahaya hangat mengikuti kursor (dan kupu-kupu biru mengikuti kursor di `Lily Bouquet`) | Planned | [system-design.md](./system-design.md) |
| FR-03 | Tap Pulse & Hold to Shatter | Tap singkat (`< 200ms`) memicu gelombang cahaya -> tahan klik (`>= 250ms`) atau tombol `Space` / tombol HUD memicu efek *shatter* -> lepas untuk menyatu kembali | Planned | [system-design.md](./system-design.md) |
| FR-04 | Orbit 3D & Zoom Macro | Drag (`> 6px`) memutar kamera 360 derajat dengan inersia -> scroll/pinch memperbesar tampilan sampai glyph ASCII terlihat tajam -> tombol `Reset view` mengembalikan sudut awal | Planned | [system-design.md](./system-design.md) |
| FR-05 | Toggle Mode ASCII/Points & Mood | Pengguna menekan toggle mode untuk beralih antara karakter ASCII dan titik cahaya halus, atau toggle mood untuk beralih antara `Midnight` dan `Golden Dusk` | Planned | [design-spec.md](./design-spec.md) |
| FR-06 | Aksesibilitas & Fallback State | Pengguna `prefers-reduced-motion` mendapat mode gerak tenang; kegagalan WebGL menampilkan `ErrorState` dengan aksi muat ulang; popover panduan bisa ditutup via `Esc` atau klik luar | Planned | [design-spec.md](./design-spec.md) |

### Primary User Flows
1. **Eksplorasi Pertama**: Buka galeri -> lihat status `Loading` singkat -> `Glass Rose` mekar penuh dalam mode ASCII -> geser kursor untuk merasakan angin dan cahaya -> tekan-tahan untuk melihat bunga pecah lalu lepas agar menyatu kembali.
2. **Pindah Karya & Suasana**: Pilih `Dusk Daisies` di dock bawah -> tekan toggle mood menjadi `Golden Dusk` -> drag untuk melihat susunan buket dan pita dari samping.
3. **Interaksi Kupu-Kupu**: Pilih `Lily Bouquet` -> gerakkan kursor perlahan mengelilingi buket -> kupu-kupu biru terbang mengejar titik kursor di ruang 3D -> zoom masuk untuk melihat detail bintik lily.

## 5. Acceptance Criteria & Edge Cases
- **FR-01**:
  - Given halaman galeri terbuka, when pengguna memilih tab `Glass Rose`, `Dusk Daisies`, atau `Lily Bouquet`, then judul spesimen, nama Latin, warna aksen, dan geometri 3D berubah tanpa reload halaman dan tanpa error konsol.
  - Edge case: Perpindahan cepat berulang antar tab membatalkan transisi sebelumnya tanpa kebocoran memori atau frame drop berat.
- **FR-02**:
  - Given kursor aktif di kanvas, when kursor melintas dekat kelopak, then partikel terdorong halus lalu kembali elastis; pada `Lily Bouquet`, kupu-kupu biru berbelok halus mendekati kursor.
  - Edge case: Saat kursor keluar dari jendela browser, angin kembali ke nol dan kupu-kupu kembali mengorbit buket secara natural.
- **FR-03**:
  - Given pointer ditekan di kanvas, when pointer dilepas `< 200ms` dengan pergeseran `<= 6px`, then gelombang cahaya menyebar dari titik klik tanpa memicu shatter.
  - Given pointer ditahan diam `>= 250ms` (atau tombol `Space` ditahan), then bunga pecah bertahap dan indikator cincin kursor mengisi penuh; saat dilepas bunga kembali utuh.
  - Edge case: Jika pengguna mulai menggeser pointer `> 6px` sebelum 250ms, gestur langsung beralih menjadi Orbit Drag dan timer shatter dibatalkan.
- **FR-04**:
  - Given pengguna melakukan drag atau scroll, then kamera berputar/zoom mulus dalam batas jarak minimum dan maksimum sehingga pengguna tidak pernah menembus keluar atau tersesat.
- **FR-05**:
  - Given pengguna menekan toggle `ASCII`/`Points` atau `Midnight`/`Golden Dusk`, then tampilan berubah seketika dengan status `aria-pressed` yang akurat pada tombol kontrol.
- **FR-06**:
  - Given perangkat tidak mendukung WebGL atau terjadi kegagalan render, then overlay `ErrorState` tampil jelas lengkap dengan tombol `Retry`.
  - Given viewport selebar `390px` (mobile), then dock bawah tetap satu baris tanpa wrap clipping, tidak ada horizontal overflow, dan semua target sentuh berukuran minimal `44x44px`.

## 6. Revision History / Changelog
| Date | Change Summary | Reason | Status |
| :--- | :--- | :--- | :--- |
| 2026-12-27 | Draft awal PRD Express Mode untuk 3 spesimen dan 4 interaksi anti-konflik | Persetujuan Gate 1 sebelum implementasi React + Three.js | Planned |
| 2026-12-27 | Upgrade arsitektur ke 3-Pass GPU (Solid 3D Mesh + Directional ASCII/Crystal Shader + UnrealBloomPass); Phase 1 fokus menyempurnakan `Glass Rose` sebelum Phase 2 | Menyamai kepadatan, Fresnel kaca, dan ketajaman grid ASCII Video 3 | In Progress |
| 2026-12-27 | Selesai Phase 2: `Dusk Daisies` (pita emas tenun + transisi Golden Dusk) dan `Lily Bouquet` (lily stargazer berbintik + mawar pastel + kertas bungkus lipat + kupu-kupu biru pengikut kursor) | Melengkapi ketiga spesimen galeri di atas pipeline 3-Pass GPU | Shipped |
| 2026-12-29 | Tambah tab utama `Pastel Bouquet` (*Lilium, Rosa alba & Tulipa*): lily putih-blush Casablanca, mawar putih 17 kelopak, 9 kuncup tulip pink tertutup, kertas linen-krem & sage, pita sutra sampanye, dan kupu-kupu pearl-gold | Permintaan buket kustom kombinasi 3 bunga favorit | In Progress |
