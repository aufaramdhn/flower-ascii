# Midnight Botanical

Galeri bunga 3D prosedural interaktif berbasis **React 19, TypeScript, Tailwind CSS v4, dan Three.js (WebGL2 + Custom GLSL)**. Seluruh geometri dan animasi berjalan langsung di GPU dalam satu kanvas layar penuh 60 FPS tanpa aset model 3D eksternal.

## 4 Spesimen Utama

| Spesimen | Engine Grafis | Fitur Khas |
| :--- | :--- | :--- |
| **Pastel Bouquet** (*Lilium, Rosa alba & Tulipa*) | Engine B: Z-Buffered Pixel Splats (~150k titik) + Kupu-kupu Pearl-Gold | 4 lily putih-blush Casablanca, 6 mawar putih 17 kelopak, 9 kuncup tulip pink belum mekar, kertas origami linen-krem & sage, pita sutra sampanye, dan kupu-kupu pearl-gold pengikut kursor |
| **Glass Rose** (*Rosa vitrea*) | Engine A: Object-Space Micro-Glyph Cloud (~39k titik) | 21 kelopak mawar mekar lebar, stroke kaligrafi ASCII mengikuti kurva 3D, morfing `Bud -> Full Bloom`, *petal-arc shatter*, shimmer air dan refleksi cermin |
| **Dusk Daisies** (*Bellis vespera*) | Engine B: Z-Buffered Pixel Splats (~130k titik) + *Raymarched Depth Self-Shadow* | 17 daisy putih dengan pusat emas phyllotaxis, pita anyaman emas *crosshatch*, dan transisi pencahayaan **Midnight** ke **Golden Dusk** |
| **Lily Bouquet** (*Lilium noctis*) | Engine B: Z-Buffered Pixel Splats (~158k titik) + Kupu-kupu Piksel (~2.2k titik) | 5 lily Stargazer pink berbintik, 8 mawar spiral 17 kelopak, daun lingkar luar, kertas origami 3 sudut satu cangkang, perakitan bertahap, dan **kupu-kupu biru Morpho** pengikut kursor |

## Interaksi Kursor & Sentuh

- **Hover**: Hembusan angin pada kelopak, lampu sorot kursor dinamis, dan panduan terbang kupu-kupu biru pada `Lily Bouquet`.
- **Tap singkat**: Memicu gelombang cahaya (*bloom pulse*) melintasi kelopak.
- **Tahan klik / tahan `Space` (atau tombol bintang)**: Memecah bunga menjadi kepingan melayang (*shatter*), lepas untuk menyatu kembali.
- **Drag**: Putar kamera orbit 360 derajat dengan inersia halus.
- **Scroll / Pinch**: Zoom masuk dan keluar hingga detail karakter ASCII maupun piksel terlihat tajam.

## Teknologi & Optimasi

- **Dual Native GPU Engine**: Engine A khusus mawar kaca kaligrafi dan Engine B khusus buket padat dengan hardware `DepthTexture` serta konversi warna sRGB ke linear agar tidak silau (*matte-velvet*).
- **Adaptive Mobile Tier**: Otomatis menurunkan kepadatan titik (`0.56x`) dengan kompensasi ukuran splat dan mengurangi langkah *raymarch self-shadow* (`8` vs `14`) di layar mobile atau CPU ber-core rendah.
- **Chunk Splitting**: `three` dan `react` dipisah ke *vendor chunk* sendiri lewat `manualChunks` di `vite.config.ts` untuk caching optimal.
- **Aksesibilitas**: Mendukung `prefers-reduced-motion`, navigasi keyboard (`Esc` pada popover panduan), tooltip ARIA kustom, dan fallback `ErrorState` jika WebGL tidak tersedia.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://127.0.0.1:5179/` di browser.

### Perintah Lain

```bash
npm test      # Menjalankan unit test Vitest
npm run build # Type check TypeScript + production build ke dist/
```

## Deploy ke Vercel

Proyek ini murni static site tanpa backend atau variabel environment khusus:

- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
