import { motion } from 'motion/react';
import { Check, X, ArrowRight, ArrowDown } from 'lucide-react';
import { EditorialImage } from './EditorialImage';
import {
  DONT_LIST,
  DO_LIST,
  BEFORE_AFTER,
  BEFORE_AFTER_NOTE,
  ECHO_TRAPS,
  GUIDE_INTRO,
  HOW_IT_WORKS,
  KEYWORD_STEPS,
  TURKEY_NOTES,
  TURKISH_NOTES,
} from '../data/guide';

interface AtsGuideSectionProps {
  onGoToAnalyzer: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const GUIDE_HERO_IMG = '/src/assets/images/guide_ats_optics_1796242802665.jpg';

// Rehber metnindeki **kalın** ve `kod` işaretlerini React öğelerine çevirir (HTML üretmez).
function Inline({
  text,
  codeClass = 'bg-stone-100 text-stone-800',
  boldClass = 'text-[#0C2127]',
}: {
  text: string;
  codeClass?: string;
  boldClass?: string;
}) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
        part.startsWith('**') ? (
          <strong key={i} className={`font-semibold ${boldClass}`}>{part.slice(2, -2)}</strong>
        ) : part.startsWith('`') ? (
          <code key={i} className={`rounded px-1 py-0.5 font-mono text-xs ${codeClass}`}>{part.slice(1, -1)}</code>
        ) : (
          part
        ),
      )}
    </>
  );
}

// Ölçülebilir örneklerdeki somut sayı ve süre aralıklarını vurgular.
function HighlightMetrics({ text }: { text: string }) {
  const parts = text.split(
    /(%\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?(?:\s+(?:saatten|saate|saat|günden|güne|gün|müşteri|kişi|dk|kat)(?![a-zA-ZçğıöşüÇĞİÖŞÜ]))?)/gi,
  );
  return (
    <>
      {parts.map((part, i) =>
        /\d/.test(part) ? (
          <strong key={i} className="font-semibold text-[#0C2127] tabular-nums">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function AtsGuideSection({ onGoToAnalyzer }: AtsGuideSectionProps) {
  return (
    <div className="space-y-10">
      {/* Editorial Hero Banner with Measured Scrim */}
      <header className="relative overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#0C2127] min-h-[280px] sm:min-h-[320px] flex items-end">
        <EditorialImage
          src={GUIDE_HERO_IMG}
          alt="Optik cam prizma altında temiz CV sayfaları"
          fallbackTitle="ATS Rehberi"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0C2127]/92 via-[#0C2127]/72 to-[#0C2127]/25"
        />
        <div className="relative z-10 max-w-2xl p-7 sm:p-10">
          <p className="text-xs font-semibold tracking-wide text-teal-300">ATS Rehberi</p>
          <h1
            style={{ textWrap: 'balance' }}
            className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Başvuru takip sistemleri CV&apos;ni nasıl okur?
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed text-teal-50/90 sm:text-base">
            {GUIDE_INTRO}
          </p>
        </div>
      </header>

      {/* 3-Step Visual Pipeline */}
      <section aria-label="ATS çalışma adımları" className="grid gap-5 md:grid-cols-3">
        {HOW_IT_WORKS.map((item, idx) => (
          <motion.div
            key={item.lead}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.06, ease: EASE_OUT }}
            className="rounded-2xl border border-[#DFD9CC] bg-white p-6"
          >
            <span className="font-mono text-xs font-semibold text-[#B45309]">{String(idx + 1).padStart(2, '0')}.</span>
            <h2 className="mt-2 text-lg font-bold text-[#0C2127]">{item.lead}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600"><Inline text={item.text} /></p>
          </motion.div>
        ))}
      </section>

      {/* Side-by-Side Do / Don't Comparison */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 border-b border-[#EAE5DA] pb-4">
            <Check className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0C2127]">Yapılması gerekenler</h2>
          </div>
          <ul className="mt-5 space-y-3.5 text-sm leading-relaxed text-stone-700">
            {DO_LIST.map((item) => (
              <li key={item.lead} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                <span>
                  <strong className="font-semibold text-[#0C2127]">{item.lead}</strong>{' '}
                  <Inline text={item.text} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 border-b border-[#EAE5DA] pb-4">
            <X className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0C2127]">Kaçınılması gerekenler</h2>
          </div>
          <ul className="mt-5 space-y-3.5 text-sm leading-relaxed text-stone-700">
            {DONT_LIST.map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                <span><Inline text={text} /></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="before-after-heading" className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7">
        <h2 id="before-after-heading" className="text-lg font-bold text-[#0C2127]">Önce ve sonra</h2>
        <p className="mt-1 text-sm text-stone-600">{BEFORE_AFTER_NOTE}</p>
        <ul className="mt-5 space-y-4 text-sm leading-relaxed">
          {BEFORE_AFTER.map((item) => (
            <li
              key={item.before}
              className="grid items-stretch gap-2.5 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] p-3.5 sm:p-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center md:gap-3"
            >
              <div className="rounded-lg border border-[#EAE5DA] bg-white/90 px-4 py-3.5">
                <span className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Zayıf
                </span>
                <p className="text-stone-600">{item.before}</p>
              </div>

              <div aria-hidden="true" className="flex items-center justify-center text-[#0F766E]">
                <ArrowDown className="h-4 w-4 md:hidden" />
                <ArrowRight className="hidden h-4 w-4 md:block" />
              </div>

              <div className="rounded-lg border border-[#0F766E]/30 bg-[#F3F8F7] px-4 py-3.5">
                <span className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Ölçülebilir
                </span>
                <p className="text-[#0C2127]">
                  <HighlightMetrics text={item.after} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Keyword Strategy & Echo Traps */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 lg:col-span-7">
          <h2 className="text-lg font-bold text-[#0C2127]">Anahtar kelime stratejisi</h2>
          <ol className="mt-4 space-y-3 text-sm leading-relaxed text-stone-700">
            {KEYWORD_STEPS.map((step, idx) => (
              <li key={step} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-[#0F766E] pt-0.5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span><Inline text={step} /></span>
              </li>
            ))}
          </ol>
        </div>

        <div className="xray-dark-grid rounded-2xl border border-[#193A44] bg-[#0C2127] p-6 sm:p-7 text-teal-50 lg:col-span-5">
          <h2 className="text-lg font-bold text-white">Yankı tuzakları ve Türkçe notlar</h2>
          <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-teal-100/85">
            {[...ECHO_TRAPS, ...TURKISH_NOTES].map((note) => (
              <p key={note}>
                <Inline text={note} codeClass="bg-white/10 text-amber-300" boldClass="text-white" />
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Turkey-specific HR Notes */}
      <section className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#0C2127]">Türkiye&apos;ye özgü başvuru notları</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TURKEY_NOTES.map((note) => (
            <div key={note.lead} className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#0C2127]">{note.lead}</h3>
              <p className="text-sm leading-relaxed text-stone-600"><Inline text={note.text} /></p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE5DA] pt-6">
          <p className="text-sm text-stone-600">
            CV&apos;nin bu kurallara ne kadar uyduğunu hemen kontrol etmek ister misin?
          </p>
          <button
            type="button"
            onClick={onGoToAnalyzer}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] cursor-pointer whitespace-nowrap shrink-0"
          >
            Analiz aracına dön
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
