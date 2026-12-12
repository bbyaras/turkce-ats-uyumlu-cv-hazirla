import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, RotateCcw } from 'lucide-react';
import { CHECKLIST_GROUPS } from '../data/content';
import { EditorialImage } from './EditorialImage';

const STORAGE_KEY = 'cv-rontgeni-checklist-v1';
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CHECKLIST_IMG = '/src/assets/images/checklist_editorial_desk_1796242803016.jpg';

export function ChecklistSection() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage access errors
    }
  }, [checkedIds]);

  const totalItems = CHECKLIST_GROUPS.reduce((sum, g) => sum + g.items.length, 0);
  const completedCount = checkedIds.length;
  const percent = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-8">
      {/* 2-Column Balanced Header + Editorial Photography */}
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#0F766E]">Kontrol Listesi</p>
            <h1
              style={{ textWrap: 'balance' }}
              className="mt-2 text-3xl font-extrabold tracking-tight text-[#0C2127] sm:text-4xl"
            >
              Göndermeden önce son kontrol
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
              Başvurunu tamamlamadan önce her maddeyi işaretle. Seçimlerin yalnızca tarayıcında
              saklanır.
            </p>
          </div>

          <div className="mt-6 space-y-3 border-t border-[#EFECE4] pt-5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs font-medium text-stone-500">Tamamlanma</span>
              <span
                data-testid="checklist-progress"
                className="font-mono text-sm font-bold text-[#0C2127] tabular-nums"
              >
                {completedCount} / {totalItems} (%{percent})
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
              <motion.div
                animate={{ scaleX: percent / 100 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                style={{ transformOrigin: 'left' }}
                className={`h-full w-full rounded-full ${
                  percent === 100 ? 'bg-emerald-600' : 'bg-[#0F766E]'
                }`}
              />
            </div>
            {completedCount > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setCheckedIds([])}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-[#0C2127] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  İşaretleri sıfırla
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#EFECE4] lg:relative lg:col-span-5 min-h-[220px]">
          <EditorialImage
            src={CHECKLIST_IMG}
            alt="Minimalist masa üzerinde keten defter, dolma kalem ve kontrol listesi"
            fallbackTitle="Kontrol Listesi"
            className="h-full w-full object-cover lg:absolute lg:inset-0"
          />
        </div>
      </div>

      {/* Checklist Groups */}
      <div className="grid gap-6 lg:grid-cols-2">
        {CHECKLIST_GROUPS.map((group, gIdx) => {
          const groupDone = group.items.filter((i) => checkedIds.includes(i.id)).length;
          return (
            <motion.section
              key={group.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, delay: gIdx * 0.05, ease: EASE_OUT }}
              className="rounded-2xl border border-[#DFD9CC] bg-white p-6"
            >
              <div className="flex items-baseline justify-between gap-3 border-b border-[#EAE5DA] pb-3.5">
                <div>
                  <h2 className="text-lg font-bold text-[#0C2127]">{group.title}</h2>
                  <p className="mt-0.5 text-xs text-stone-500">{group.description}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-stone-500 tabular-nums shrink-0">
                  {groupDone}/{group.items.length}
                </span>
              </div>

              <ul className="mt-4 space-y-2">
                {group.items.map((item) => {
                  const isChecked = checkedIds.includes(item.id);
                  return (
                    <li key={item.id}>
                      <label
                        className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors cursor-pointer select-none ${
                          isChecked
                            ? 'border-teal-200/80 bg-teal-50/40 text-stone-500'
                            : 'border-transparent hover:border-[#E5E0D5] hover:bg-[#FAF8F4] text-[#111C20]'
                        }`}
                      >
                        <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleItem(item.id)}
                            className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                          />
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150 ${
                              isChecked
                                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                                : 'border-stone-300 bg-white text-transparent peer-focus-visible:ring-2 peer-focus-visible:ring-teal-700'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
                          </span>
                        </span>
                        <span className={isChecked ? 'line-through decoration-stone-400' : ''}>
                          {item.text}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </motion.section>
          );
        })}
      </div>
    </div>
  );
}
