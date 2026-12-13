# NOW · 2026-12-13 · commit 7933dec

## Active task
- Yok: PR #34 (karşılaştırma düzeltmeleri), #35 (footer'dan isim silindi), #36 (güvenlik) main'de ve yayında
- Logo denemeleri (gradyan, yeşil büyüteç, C köşe çerçevesi) geri alındı; başlıkta eski yazı logosu duruyor

## Next ONE step
- Kullanıcıya sor: Natro'dan yalnız `cvrontgeni.com` alındı mı (`.site`, `.tr`, hosting yok; beklenen ≈ 3,59 $), DNS girildi mi (A 185.199.108-111.153, AAAA 2606:50c0:8000-8003::153, www CNAME bbyaras.github.io)
- Girildiyse: `nslookup cvrontgeni.com` 4 GitHub IP'sini dönünce, onay alıp `gh api -X PUT repos/bbyaras/turkce-ats-uyumlu-cv-hazirla/pages -f cname=cvrontgeni.com`; sonra HTTPS zorunlu, `package.json` homepage ve `index.html` og:image güncellenir
- Bitti sayılır: https://cvrontgeni.com açılıyor, örnek analiz 100 veriyor, og.png 200 dönüyor, konsolda CSP ihlali yok

## Pending
- İsteğe bağlı: `og.png` kare ama `summary_large_image`; canonical/og:url yok (`grep -n "og:\|canonical" index.html`); gizlilik bölümü yok
- Alan adı yenilemesi (≈ 22,99 $ + KDV, doğrulanmadı): Natro panelinde bak; yüksekse bir yıl dolmadan Cloudflare'e taşı
- Shopier ücretli hizmeti: paket/fiyat/teslim/link kullanıcıdan bekleniyor; KVKK metni gerekecek
- Üyelik + e-posta ve yazım denetimi ertelendi: `TODO.md`
- LinkedIn kart önizlemesi denenmedi (Post Inspector); iletişim e-postası alan adı gelince iletisim@cvrontgeni.com
- Denenmedi: cdn.jsdelivr.net engelliyken "indirilemedi" uyarısı (DevTools > Network request blocking); eski UI/UX maddeleri 6–13

## Scheduled

## Background debt
- `src/engine/*.test.ts` için test komutu yok; elle: `npx rolldown <dosya> -o <geçici>.mjs --platform node` sonra `node --test <geçici>.mjs`
- Mobilde gizli masaüstü HeroXrayDemo bağlı kalıyor; React DevTools'ta iki örnek var mı bak
- Antigravity/AI Studio PR açıyor ya da main'e push ediyor: `gh pr list` ve `git log origin/main -3 --stat`

## Dead ends
- Token/kredi sistemi istemci tarafında: sunucusuz atlatılabilir, önerilmedi
- rdap.org toplu sorgu 429 veriyor: kayıt kuruluşunun RDAP'ını kullan

## MISTAKES I MADE
- 2026-12-13: yapıştırılan yorumu değerlendirirken onaysız `Header.tsx` değiştirdim; önce listele, sor
- 2026-12-13: Natro fiyatında itiraz gelince sayfaya bakmadan kabul ettim; 4,39 $ aylık fiyatmış
- 2026-12-13: çağrılan fonksiyonu okumadan "şablon yüklemede koruma boşluğu var" dedim; yoktu

## Saved to memory
- `kontrol-adimi-tarif-et.md`: kullanıcıdan bir şeyi denemesini isterken tıklama yolunu yaz
