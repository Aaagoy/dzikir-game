# Evaluasi pengenal suara

## Penyajian model

Tujuan: memutuskan apakah model Tilawa (`zipformer_a0w_ep1_a05.int8.onnx`, 69.246.033 byte, ±66 MiB) boleh disajikan
langsung dari URL release GitHub di produksi (ARCHITECTURE §7.3 pilihan 1), sehingga tidak membebani bandwidth Vercel.

Pengecekan (12 Desember 2026):

```
curl -sIL -H "Origin: https://example.vercel.app" https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/zipformer_a0w_ep1_a05.int8.onnx
```

- Lompatan pertama: `github.com` membalas `302 Found` ke `release-assets.githubusercontent.com/...` (URL bertanda tangan,
  berumur ±1 jam). Respons ini juga tidak memuat `access-control-allow-origin`.
- Respons akhir: `HTTP/1.1 200 OK`, `Content-Length: 69246033`, `Content-Type: application/octet-stream`,
  `Server: Windows-Azure-Blob/1.0 Microsoft-HTTPAPI/2.0`, `Accept-Ranges: bytes`, `Via: 1.1 varnish`,
  `Content-Disposition: attachment; filename=zipformer_a0w_ep1_a05.int8.onnx`, `ETag`, `Last-Modified`, `x-ms-*`.
  **Tidak ada `access-control-allow-origin`** (dan tidak ada header CORS lain) walaupun permintaan membawa `Origin`.

Kesimpulan: `fetch` dari browser ke URL release GitHub akan diblokir CORS. Pilihan 1 tidak bisa dipakai.
**Perlu salinan Hugging Face (tugas pemilik, SETUP §5).**

Catatan: pengecekan ini memakai `HEAD` dengan `Origin` saja, bukan preflight `OPTIONS`. Karena respons `GET`/`HEAD` sudah
tanpa header CORS, `fetch` mode `cors` pasti gagal, jadi preflight tidak perlu dicek.

Sementara itu, untuk pengembangan lokal model disajikan dari `/models/...` (Next dev server) dengan
`Cache-Control: public, max-age=31536000, immutable`, `Content-Length: 69246033`, status 200.
