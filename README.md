# threejs-render-pipeline

Jalur render paralel **deterministik** untuk PNG-sequence Three.js (1080×1920) memakai GitHub Actions.

## Cara kerja
- `index.html` — adegan Three.js. SEMUA nilai acak berasal dari generator berbiji tetap
  (mulberry32) dan `Math.random` global dipaku ke stream berbiji, supaya frame yang sama
  identik piksel di mesin/sesi mana pun (termasuk kernel SSAO dari SSAOPass).
- `render.cjs` — harness render berparameter:
  - `node render.cjs --start 0 --end 45 --out frames` (irisan frame, nama global `f_0000.png`)
  - `node render.cjs --frames 0,360,719 --out idframes` (frame tertentu saja)
- `.github/workflows/render.yml` — workflow_dispatch:
  - 16 job shard paralel × 45 frame; tiap job encode irisannya jadi segmen MP4
    (libx264, CRF 17, yuv420p, 60 fps — parameter identik semua shard) + menyimpan
    frame pertama & terakhir shard sebagai PNG bukti batas antar job.
  - 2 job `identity` (a/b) merender frame 0/360/719 sebagai PNG dari mesin independen
    untuk uji identitas piksel antar mesin.
  - 1 job `combine` menyambung segmen (ffmpeg concat, -c copy) dan memverifikasi hasil.

## Memakai untuk adegan berikutnya
1. Ganti `index.html` dengan adegan baru (pertahankan blok determinisme di kepala berkas).
2. Sesuaikan jumlah shard/frame di matrix workflow bila jumlah frame berubah.
3. Jalankan workflow dari tab Actions → unduh artifact segmen/final.

Tidak ada rahasia/kredensial apa pun di repo ini.
