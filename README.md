# 阿美語學習 — Siwkolan Amis

Aplikasi belajar **秀姑巒阿美語 (Siwkolan Amis)** dengan antarmuka Mandarin
Tradisional. Materi mengikuti kamus ILRDF yang diberikan pengguna:
[原住民族語言線上辭典](https://e-dictionary.ilrdf.org.tw/singleSearch?tribeId=e68273b9-1f2b-4c42-8d95-f52189ab24b7&tribeName=%E9%98%BF%E7%BE%8E%E8%AA%9E).

Versi petualangan berisi **502 kata, 999 definisi, 454 contoh kalimat,
956 rekaman asli, dan 142 unit / 1.136 soal** untuk satu putaran lengkap.

## Menjalankan aplikasi

Jika mengunduh source dari GitHub, buat versi offline terlebih dahulu dengan
`python -X utf8 build.py`, lalu buka `zuyu_learning_app.html` menggunakan Chrome
atau Edge. HTML ini memuat materi,
gambar, animasi, dan seluruh rekaman yang digunakan. Belajar dan mendengarkan
rekaman tidak membutuhkan koneksi internet. Tautan kamus memerlukan internet.
Ukuran HTML cukup besar karena menyimpan rekaman asli tanpa kompresi ulang; berkas
hasil build ini dibuat lokal dan tidak disimpan di GitHub.

Desain baru memakai peta petualangan, Aru si rusa, cerita per bab, misi harian,
koleksi, toko aksesori, dan enam mode latihan: pengantar, dengar, pilihan makna,
pilih kata, susun kalimat, ejaan, pasangan, serta tantangan penjaga. Materi contoh
Indonesia–Inggris dari prototipe desain sudah diganti dengan data Siwkolan Amis resmi.

Untuk browser lokal dan perekaman mikrofon, jalankan dari direktori ini:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Buka [aplikasi lokal](http://127.0.0.1:8765/zuyu_learning_app.html).

1. Isi nama panggilan dan pilih target harian.
2. Dengarkan empat kosakata dan contoh asli dalam pengantar unit.
3. Kerjakan delapan soal; minimal enam benar membuka unit berikutnya.
4. Halaman 複習 menyediakan pencarian, semua definisi asli, contoh kalimat,
   pasangan kata, pengulangan terjadwal, serta latihan mengikuti rekaman.
5. Halaman 我的 menyimpan pengaturan dan ekspor/impor cadangan JSON.

## Materi dan sumber

Materi dipilih dari entri kamus berlabel 秀姑巒阿美語 yang bersumber pada
學習詞表, 九階教材, atau 生活會話篇 dan memiliki rekaman asli yang dapat diputar.
Ini kurikulum kosakata dan contoh kalimat dari sumber tersebut, bukan salinan
seluruh kamus atau seluruh tata bahasa Amis.

Ejaan, tanda baca, arti Mandarin, definisi tambahan, dan contoh kalimat dipertahankan
persis dari respons resmi. Contoh yang dipakai membahas makna yang sama dengan
arti dalam latihan. Tombol 釋義與例句 membuka seluruh definisi yang disediakan
kamus untuk kata itu; arti yang sedang dilatih diberi label 本課練習詞義.
Setiap kata dan contoh memiliki tautan ke kamus, ID entri, ID arti, ID rekaman,
ID berkas, dan hash SHA-256. Tidak ada suara sintetis atau rekaman Nanshi.

Berkas resmi yang kosong/rusak dikeluarkan dari materi latihan: 19 entri, termasuk
`nanom`, tidak memiliki rekaman kata yang dapat diputar. Berkas kosong tersebut
sudah diambil ulang dari server resmi dan hasilnya tetap sama. Daftar ID, kata,
hash, sumber, serta alasan tersedia dalam `dictionary-exclusions.json`.
Rekaman tidak diganti dengan pelafalan buatan atau dari dialek lain.
Jumlah final dapat dilihat pada `audit-language.json`.

Judul unit mengatur alur latihan; unit terakhir suatu kelompok dapat mengulang
kata untuk tetap menyediakan empat kata dan delapan soal. Kata yang memiliki arti
Mandarin sama tidak menjadi pilihan ganda yang ambigu.

## Fitur

- Pilihan arti, latihan mendengarkan, memilih kosakata Amis, dan mengetik ejaan.
- Koreksi jawaban, progres pelajaran, hasil, pembukaan unit, dan melanjutkan sesi
  setelah muat ulang.
- Pengulangan terjadwal 1/3/7/14/30 hari; kata yang salah diprioritaskan.
- XP, target harian, streak tanggal lokal, riwayat, dan pencapaian.
- Koin hadiah, toko aksesori rusa, dan tantangan dua pemain bergiliran pada satu perangkat.
- Lima hati dengan pemulihan; hati habis tetap mengizinkan latihan.
- Rekaman kata dan contoh tersedia offline. Rekaman mikrofon disimpan sementara
  untuk didengarkan sendiri, tanpa diunggah atau dinilai otomatis.
- Rusa interaktif, transisi singkat, respons tombol, indikator audio, combo jawaban,
  animasi jawaban benar/salah, dan animasi perayaan. Efek bunyi lembut untuk
  jawaban dan hadiah mengikuti pilihan 答題提示音; audio kamus tetap diputar
  hanya saat diminta. Pilihan 減少動態效果 dan pengaturan sistem dihormati.
- Tampilan ponsel/desktop, keyboard, dialog native, validasi cadangan,
  dan pesan bila penyimpanan gagal.

Profil dan progres disimpan lokal di browser; aplikasi ini tidak memiliki akun,
sinkronisasi cloud, atau pertandingan internet. Mikrofon memerlukan dukungan
MediaRecorder dan izin browser. Audio resmi dapat diputar tanpa izin mikrofon.

## Progres dan cadangan

Progres Siwkolan memakai `zuyu.adventure.siwkolan.v4` dan courseId
`amis-siwkolan-dictionary-v1`. Progres Nanshi dalam `zuyu.learning.amis.v2` tetap
disimpan terpisah. Nama dan preferensi dapat diteruskan, sedangkan XP, koin,
jawaban, dan penyelesaian unit Nanshi tidak dihitung sebagai pelajaran Siwkolan.
Cadangan Nanshi lama dapat diekspor melalui profil jika ditemukan dalam browser.

Versi aplikasi Nanshi sebelumnya tersedia dalam `_archive/nanshi-2026-10-06/`.
Ekspor cadangan sebelum menghapus data browser atau berpindah antara file://,
localhost, atau perangkat. Lokasi tersebut memiliki penyimpanan masing-masing.

## Hak cipta

Materi dan rekaman milik 財團法人原住民族語言研究發展基金會 dan sumber yang
dicantumkan kamus. Atribusi serta tautan sumber dipertahankan. Penggunaan ini untuk
pembelajaran pribadi nonkomersial, sesuai
[pengumuman hak cipta resmi](https://e-dictionary.ilrdf.org.tw/about?id=6c987092-47c7-ef11-bd58-00155db40116).
Materi tidak dinyatakan sebagai Creative Commons atau bebas didistribusikan ulang.

## Pengembangan dan pemeriksaan

`dictionary_import.py` mengambil respons resmi serta rekaman asli dan menyimpan
cache sumber. `dictionary_audit.py` memeriksa ID, teks, arti, contoh, dan hash media
terhadap respons tersebut. `build.py` membuat kursus dan HTML mandiri;
`styles.css`, `engine.js`, `games.js`, serta `app.js` menyediakan tampilan dan perilaku.

```powershell
python -X utf8 dictionary_import.py
python -X utf8 build.py
python -X utf8 audit-language.py
node test-engine.cjs
python audit-built.py
```

Impor membutuhkan internet; build dan pemeriksaan menggunakan cache lokal.
Hasil pemeriksaan sumber ada dalam `dictionary-audit.json`; pemeriksaan HTML
final ada dalam `audit-language.json`. Catatan pengujian ada dalam `AUDIT.md`.
