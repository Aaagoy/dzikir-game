# Catatan: versi laptop dan layar memuat pertama kali (15 Desember 2026)

Permintaan pemilik: app bisa dipakai nyaman dari laptop atau komputer, dan info unduhan 66 MB tidak ditampilkan;
cukup layar memuat dengan pesan agar bersabar saat pertama kali.

## Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D1 | Dialog "Unduh pengenal suara" (ukuran + peringatan kuota) dihapus. Mulai langsung berjalan, lalu `FirstLoadNotice` ("Mohon bersabar…") tampil dengan garis progres sampai pengenal suara mendengarkan. Hanya muncul saat model belum ada di cache. | Permintaan pemilik. Catatan hilang begitu mendengarkan, jadi level berikutnya tidak menampilkannya lagi. |
| D2 | Model tetap baru dimuat saat Mulai ditekan, tidak saat halaman dibuka. | Mengunduh 66 MB hanya karena membuka halaman akan menghabiskan kuota orang yang sekadar melihat-lihat. |
| D3 | Angka "66 MB" dihapus dari /tentang dan /privasi. Privasi tetap menyebut bahwa model disimpan di cache browser. | Sesuai permintaan pemilik, tanpa menghilangkan informasi data yang disimpan. |
| D4 | Lebar laptop memakai token `max-w-phone` / `max-w-read` / `max-w-app` (DESIGN-SYSTEM §6a). Breakpoint `md` untuk peta dua kolom, `lg` untuk header satu baris, beranda dan profil dua kolom, serta lafal 56 px. | Pola laptop yang umum, tanpa mengubah tampilan HP. |
| D5 | Teks "HP-mu" diganti "perangkatmu" (beranda, Tentang, Privasi, profil). Beranda menyebut "dari HP atau laptop". | Sekarang app memang untuk laptop dan komputer juga, jadi kata "HP" tidak lagi tepat. |
| D6 | Formulir akun tetap selebar kolom HP di tengah layar laptop. | Formulir pendek lebih mudah diisi di kolom sempit. |

## Belum dicek

- Mikrofon diblokir di browser bawaan aplikasi, jadi unduhan model sampai "Mendengarkan…" di laptop belum dicoba
  langsung. Perlu dicoba pemilik di Chrome atau Edge laptop.
