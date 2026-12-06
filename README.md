# Jelajah Jatim

Website katalog dan rekomendasi wisata Jawa Timur berbasis HTML, CSS, dan JavaScript murni. Tidak membutuhkan backend atau API key. Dataset berisi 104 destinasi dari `dataset_hasil/final/wisata_final.csv` pada project Big Data lama; ID serta atribut sumber dipertahankan pada properti `source` di setiap entri `js/data.js`. Rating Puncak B29 yang tidak valid dipertahankan sebagai data sumber dan tidak ditampilkan sebagai rating katalog.

## Menjalankan

- Cara termudah: buka `index.html` langsung di browser.
- Untuk pengalaman lokal yang lebih konsisten, jalankan server statis (misalnya ekstensi Live Server di VS Code), lalu buka alamat lokal yang diberikan.
- Peta Leaflet/OpenStreetMap dan font memerlukan koneksi internet. Sebanyak 56 foto sumber disimpan lokal di `assets/images/` dengan metadata atribusi/lisensi pada data destinasi. Destinasi tanpa foto sumber memakai placeholder lokal.

## Fitur

- 104 destinasi Jawa Timur dengan ID asli, nama, kategori, kabupaten/kota, harga, rating, ulasan, deskripsi, fasilitas, access score, koordinat, serta metadata foto jika tersedia.
- Cari, filter kategori, dan pengurutan destinasi.
- Registrasi/login lokal dengan validasi dan sesi persisten di Local Storage. Kata sandi disimpan sebagai hash PBKDF2 bersalt, tetapi akun browser ini bukan sistem autentikasi yang aman.
- Profil pengguna dapat diedit, termasuk nama, username, email, avatar bawaan, serta preferensi.
- Rating 1–5 dengan alasan dan komentar dapat dikirim, diedit, dan dihapus; riwayat mencatat foto, rating, komentar, serta tanggal.
- Akun, profil, avatar, preferensi, dan rating hanya tersimpan pada browser/perangkat masing-masing. Data tidak tersinkronisasi antarperangkat dan tidak dikirim ke server.
- Rekomendasi Content-Based menggunakan TF-IDF dan cosine similarity. Fitur kata berasal dari nama, lokasi, kategori, tag, deskripsi, fasilitas, dan akses.
- Collaborative Filtering berbasis tetangga pengguna dari interaksi contoh di `js/recommendation.js`; ID contoh dipetakan ke ID destinasi sumber yang tersedia. Nilai contoh hanya untuk demonstrasi, bukan hasil penelitian.
- Skor hybrid menggabungkan CBF 65% dan CF 35% setelah ada rating positif. Rating 1–2 memberi penalti kemiripan konten, rating 3 netral, dan destinasi yang telah dinilai disembunyikan dari urutan rekomendasi personal (tetap tersedia pada Semua destinasi).
- Peta Leaflet dengan tile OpenStreetMap dan marker destinasi.

> Jangan gunakan ulang kata sandi penting. Local Storage dapat dibaca atau diubah oleh orang yang memakai browser/perangkat tersebut; login ini hanya untuk pengalaman lokal, bukan perlindungan akun sungguhan.

## Menerbitkan lewat GitHub Pages

1. Buat repository GitHub dan unggah seluruh isi folder ini ke branch `main`.
2. Buka **Settings → Pages** pada repository.
3. Pada **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/(root)`, lalu **Save**.
4. Tunggu proses publikasi selesai dan buka URL yang ditampilkan GitHub Pages. Path CSS/JavaScript pada website sudah relatif sehingga dapat digunakan pada project Pages.

## Struktur

```text
index.html
css/style.css
js/data.js
js/app.js
js/recommendation.js
assets/images/
README.md
```

Data hasil migrasi memiliki 6 kategori dan mencakup data sumber, termasuk nilai kosong dan penanda kualitas, tanpa mengisi atribut yang tidak tersedia.
