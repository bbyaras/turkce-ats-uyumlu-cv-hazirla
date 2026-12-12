# NOW · 2026-12-13 · commit 103257b

## Active task
- Yok: PR #26–#32 main'de ve yayında (github.io); Google AI commit'i 38f78c1 incelendi, kaldı

## Next ONE step
- Kullanıcıya sor: Natro'dan yalnız `cvrontgeni.com` alındı mı (`.site`, `.tr`, hosting yok; beklenen ≈ 3,59 $), DNS girildi mi (A 185.199.108-111.153, AAAA 2606:50c0:8000-8003::153, www CNAME bbyaras.github.io)
- Girildiyse: `nslookup cvrontgeni.com` 4 GitHub IP'sini dönünce, onay alıp `gh api -X PUT repos/bbyaras/turkce-ats-uyumlu-cv-hazirla/pages -f cname=cvrontgeni.com`; sonra HTTPS zorunlu, `package.json` homepage ve `index.html` og:image güncellenir
- Bitti sayılır: https://cvrontgeni.com açılıyor, örnek analiz 100 veriyor, og.png 200 dönüyor

## Pending
- Canlı karşılaştırma 375 px'te #32 sonrası açılmadı: siteyi aç, "Örnek iki sürümle dene", `document.documentElement.scrollWidth` 375 olmalı; masaüstü görünümüne de bak
- Alan adı yenilemesi (≈ 22,99 $ + KDV, doğrulanmadı): Natro panelinde bak; yüksekse bir yıl dolmadan Cloudflare'e taşı
- Shopier ücretli hizmeti: paket/fiyat/teslim/link kullanıcıdan bekleniyor; KVKK metni gerekecek
- Üyelik + e-posta ve yazım denetimi ertelendi: `TODO.md`
- LinkedIn kart önizlemesi denenmedi (Post Inspector); iletişim e-postası alan adı gelince iletisim@cvrontgeni.com
- Eski UI/UX maddeleri 6–13 bu oturumda yeniden kontrol edilmedi: canlı sitede tek tek bak

## Scheduled

## Background debt
- `src/engine/*.test.ts` doğrudan çalışmıyor: tsx/vitest kurulu değil
- Mobilde gizli masaüstü HeroXrayDemo bağlı kalıyor; React DevTools'ta iki örnek var mı bak
- Google AI Studio doğrudan main'e push ediyor (bun.lock geri gelebilir): `git log origin/main -3 --stat`

## Dead ends
- Token/kredi sistemi istemci tarafında: sunucusuz atlatılabilir, önerilmedi
- rdap.org toplu sorgu 429 veriyor: kayıt kuruluşunun RDAP'ını kullan

## MISTAKES I MADE
- 2026-12-13: yapıştırılan yorumu değerlendirirken onaysız `Header.tsx` değiştirdim; önce listele, sor
- 2026-12-13: Natro fiyatında itiraz gelince sayfaya bakmadan kabul ettim; 4,39 $ aylık fiyatmış

## Saved to memory
- `yorum-once-onay.md`: yapıştırılan yorum/öneri → değerlendir, onaysız değiştirme
