# SILUET · See it. Wear it. Own it.

Katalog simulasi 10 produk dengan 20 varian, galeri ilustrasi AI dan foto produk, gantungan interaktif, tas serta wishlist.

Gunakan Node.js 24. Jalankan `npm ci`, `npm test`, lalu `npm run dev` dan buka http://localhost:3000. Untuk produksi lokal gunakan `npm run build` lalu `npm start`.

Kamera memerlukan HTTPS atau localhost. MediaPipe melacak pose di perangkat tanpa audio atau unggahan video. Pilih Manual untuk menyesuaikan posisi pakaian. AR adalah simulasi visual, bukan pengukuran badan atau jaminan ukuran. Lisensi MediaPipe ada di public/pose.

## Interaksi
Geser gantungan dengan mouse atau layar sentuh. Klik satu pakaian untuk menghadapkannya ke depan. Klik lagi untuk membuka detail. Tombol panah juga tersedia.

## Deployment Vercel
Gunakan proyek Next.js dengan Node.js 24 dan direktori utama repo sebagai root. Instal dengan `npm ci` dan build dengan `npm run build`. Tidak perlu API key. Aktifkan Deployment Protection untuk semua domain sebelum deployment dan periksa bahwa pengguna tanpa sesi diarahkan ke login. Hindari publikasi produksi tanpa izin pemilik.
