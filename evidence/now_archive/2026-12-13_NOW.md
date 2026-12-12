# NOW · 2026-12-12 · commit df368ae

## Active task
- Yok: PR #16–#25 hepsi main'de; canlı site güncel (github.io)

## Next ONE step
- Kullanıcıya sor: cvrontgeni.com alındı mı, DNS girildi mi (A 185.199.108-111.153, AAAA 2606:50c0:8000-8003::153, www CNAME bbyaras.github.io)
- Girildiyse: `nslookup cvrontgeni.com` 4 GitHub IP'sini dönünce, onay alıp `gh api -X PUT repos/bbyaras/turkce-ats-uyumlu-cv-hazirla/pages -f cname=cvrontgeni.com`; sonra HTTPS zorunlu, `package.json` homepage ve `index.html` og:image adresi güncellenir
- Bitti sayılır: https://cvrontgeni.com açılıyor, örnek analiz 100 veriyor, og.png 200 dönüyor

## Pending
- Shopier ücretli "güncel CV PDF" hizmeti: paket/fiyat, teslim süresi, CV'nin nasıl alınacağı ve Shopier linki kullanıcıdan bekleniyor; KVKK onayı + aydınlatma metni gerekecek
- LinkedIn kart önizlemesi denenmedi: LinkedIn Post Inspector'a site adresini gir, og.png görünmeli
- İletişim e-postası kişisel Gmail; alan adı gelince iletisim@cvrontgeni.com yönlendirmesine geçmek önerildi
- UI/UX önerileri 6–13 (Açık Kaynak etiketi, "S.9" rozetleri, tekrar eden bulgular, puan etiketi çelişkisi, iki "Örnekle dene") yapılmadı

## Scheduled

## Background debt
- `src/engine/*.test.ts` çalıştırılamıyor: tsx/vitest kurulu değil
- Mobilde gizli masaüstü HeroXrayDemo da bağlı kalıyor (zamanlayıcılar boşa döner); ölç: React DevTools'ta iki örnek

## Dead ends
- Token/kredi sistemi istemci tarafında: sunucusuz atlatılabilir, önerilmedi
- rdap.org toplu sorgu 429 veriyor: doğrudan kayıt kuruluşu RDAP'ı kullan

## MISTAKES I MADE
- 2026-12-11: non-ASCII `proTips.ts` üzerinde `sed -i` kullandım (RULES §7); bozulma yoktu ama Python/Edit kullan
- 2026-12-11: iyzico'nun şirket şartı istediğini doğrulamadan söyledim; ticari/yasal iddiada önce kaynağa bak

## Saved to memory
