import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Pause, Play, ScanLine } from 'lucide-react';
import { EditorialImage } from './EditorialImage';

const HERO_STUDIO_IMG = '/src/assets/images/hero_xray_backdrop_1796242803073.jpg';

export function HeroXrayDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [autoScan, setAutoScan] = useState(!prefersReducedMotion);
  const [scanPercent, setScanPercent] = useState(56);
  const [isHovering, setIsHovering] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion || !autoScan || isHovering) return;

    let rafId = 0;
    let startTime: number | null = null;
    const duration = 4200;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = (now - startTime) % duration;
      const phase = elapsed / duration;
      const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      setScanPercent(12 + wave * 80);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoScan, isHovering, prefersReducedMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relY = ((e.clientY - rect.top) / rect.height) * 100;
    const clamped = Math.max(8, Math.min(94, relY));
    setScanPercent(clamped);
  };

  const roundedPct = Math.round(scanPercent);

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white p-5 shadow-[0_24px_60px_-28px_rgba(12,33,39,0.22)]">
      {/* Subtle studio photography frame ribbon at top edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 overflow-hidden opacity-25">
        <EditorialImage
          src={HERO_STUDIO_IMG}
          alt=""
          fallbackTitle="CV Röntgeni"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/80 to-white" />
      </div>

      {/* Scanner top bar */}
      <div className="relative z-10 mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0C2127]">
          <ScanLine className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <span className="whitespace-nowrap">
            <span className="hidden sm:inline">Canlı ATS </span>Tarama Önizlemesi
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-medium text-stone-600 tabular-nums whitespace-nowrap">
            %{roundedPct}<span className="hidden sm:inline"> tarandı</span>
          </span>
          <button
            type="button"
            onClick={() => setAutoScan((v) => !v)}
            aria-label={autoScan ? 'Otomatik taramayı duraklat' : 'Otomatik taramayı başlat'}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-1 text-xs sm:min-h-0 sm:px-2.5 font-medium text-[#0C2127] transition-colors hover:border-[#C7BFB0] hover:bg-stone-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            {autoScan ? (
              <>
                <Pause className="h-3 w-3 text-[#0F766E]" aria-hidden="true" />
                Duraklat
              </>
            ) : (
              <>
                <Play className="h-3 w-3 text-[#0F766E]" aria-hidden="true" />
                Oynat
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive dual-layer X-ray document stage */}
      <div
        ref={stageRef}
        onPointerEnter={() => setIsHovering(true)}
        onPointerLeave={() => setIsHovering(false)}
        onPointerMove={handlePointerMove}
        role="img"
        aria-label="CV dosyasının insan gözü ve ATS yazılımı arasındaki röntgen karşılaştırması"
        className="relative z-10 flex-1 min-h-[336px] overflow-hidden rounded-xl border border-[#DDD7C9] bg-[#FAF8F4] select-none cursor-ns-resize"
      >
        {/* Bottom layer: Human-readable visual CV */}
        <div className="absolute inset-0 flex flex-col justify-between bg-[#FFFEFC] p-5 text-[#111C20]">
          <div>
            <div className="flex items-baseline justify-between border-b border-[#E8E3D8] pb-2.5">
              <div>
                <p className="font-display text-base font-bold tracking-tight text-[#0C2127]">
                  Ad Soyad
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  İstanbul · ad.soyad@eposta.com · +90 532 000 00 00
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#B45309]">Senin gördüğün</span>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <p className="text-[11px] font-bold tracking-wide text-[#0F766E] uppercase">
                  İş Deneyimi
                </p>
                <div className="mt-1 flex items-baseline justify-between text-xs">
                  <span className="font-semibold text-[#0C2127]">Kıdemli Yazılım Mühendisi</span>
                  <span className="font-mono text-[11px] text-stone-500">03/2022 - Günümüz</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-xs leading-snug text-stone-600">
                  <li>• Günlük 2M istek işleyen REST API yanıt süresini %35 düşürdüm.</li>
                  <li>• PostgreSQL sorgularıyla rapor süresini 40 dk&apos;dan 6 dk&apos;ya indirdim.</li>
                  <li>• 4 kişilik ekiple üretim hatalarını %20 azalttım.</li>
                </ul>
              </div>

              <div>
                <p className="text-[11px] font-bold tracking-wide text-[#0F766E] uppercase">
                  Yetenekler
                </p>
                <p className="mt-1 text-xs text-stone-600">
                  Python, FastAPI, PostgreSQL, Docker, CI/CD, AWS, Agile
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#EFECE4] pt-2.5 text-[11px] text-stone-400">
            <span>Tek sütunlu A4 düzen</span>
            <span>Fareyi gezdirerek tara</span>
          </div>
        </div>

        {/* Top layer: Deep Midnight Petrol ATS X-Ray parsed layer */}
        <div
          style={{
            clipPath: `inset(0 0 ${100 - scanPercent}% 0)`,
          }}
          className="xray-dark-grid absolute inset-0 flex flex-col justify-between bg-[#0C2127] p-5 font-mono text-teal-50"
        >
          <div>
            <div className="flex items-baseline justify-between border-b border-teal-900/70 pb-2.5">
              <div>
                <p className="text-sm font-semibold text-white">ad: Ad Soyad</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-teal-300">
                  <span>e-posta ✓</span>
                  <span>telefon ✓</span>
                  <span>bağlantı ✓</span>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[11px] text-amber-300/90">Yazılımın okuduğu</span>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <p className="text-xs font-semibold text-amber-300">Deneyim bölümü bulundu</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-teal-300">
                  <span>pozisyon ✓</span>
                  <span>tarih: 03/2022 - Günümüz ✓</span>
                  <span>3 madde ✓</span>
                </div>
                <div className="mt-1.5 space-y-1 text-[11px] text-teal-100/85">
                  <p>
                    sayısal sonuç: 2M, %35 ✓
                  </p>
                  <p>
                    sayısal sonuç: 40→6 dk ✓
                  </p>
                  <p>
                    sayısal sonuç: 4 kişi, %20 ✓
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-amber-300">Yetenekler bölümü bulundu</p>
                <p className="mt-1 text-xs text-teal-300">
                  ilanla eşleşen beceriler: python · fastapi · postgresql · docker · aws ✓
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-teal-900/70 pt-2.5 text-[11px] text-teal-200/70">
            <span>okuma sırası düzgün ✓</span>
            <span className="text-teal-300">kritik sorun yok</span>
          </div>
        </div>

        {/* Luminous Teal-Amber X-ray laser beam */}
        <motion.div
          style={{ top: `${scanPercent}%` }}
          className="pointer-events-none absolute inset-x-0 z-10 -translate-y-1/2"
        >
          <div className="h-[2px] w-full bg-gradient-to-r from-teal-300 via-[#2DD4BF] to-amber-300 shadow-[0_0_18px_2px_rgba(45,212,191,0.75)]" />
          <div className="h-6 w-full bg-gradient-to-b from-teal-400/20 to-transparent" />
        </motion.div>
      </div>

      {/* Subtle footer caption */}
      <p className="relative z-10 mt-3.5 text-xs text-stone-500">
        Röntgen çizgisini fareyle yukarı-aşağı sürükleyerek CV katmanlarını anlık inceleyebilirsin.
      </p>
    </div>
  );
}
