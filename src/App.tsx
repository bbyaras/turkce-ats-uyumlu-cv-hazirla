import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Header, type NavSection } from './components/Header';
import { AnalyzerSection, runLocalCvAnalysis } from './components/AnalyzerSection';
import { AtsGuideSection } from './components/AtsGuideSection';
import { CompareSection } from './components/CompareSection';
import { ChecklistSection } from './components/ChecklistSection';
import { FaqSection } from './components/FaqSection';
import { RecentSessionsBar } from './components/RecentSessionsBar';
import {
  clearSavedSessions,
  deleteSavedSession,
  loadSavedSessions,
  saveAnalysisSession,
  type SavedAnalysisSession,
} from './engine/sessionHistory';
import { TemplatesSection } from './components/TemplatesSection';
import { SAMPLE_CV_TR, SAMPLE_JOB_TR, type CvTemplateItem } from './data/content';
import type { AnalysisResult } from './engine/types';
import type { LoadedCvDocument } from './engine/fileLoader';
import { formatAnalysisError } from './engine/pythonBridge';

const VALID_SECTIONS: NavSection[] = ['kontrol', 'karsilastir', 'rehber', 'liste', 'sablonlar', 'sss'];
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BASE_TITLE = 'CV Röntgeni — Türkçe ATS CV kontrolü';
const SECTION_TITLES: Record<NavSection, string> = {
  kontrol: BASE_TITLE,
  karsilastir: 'Karşılaştır — CV Röntgeni',
  rehber: 'ATS Rehberi — CV Röntgeni',
  liste: 'Kontrol Listesi — CV Röntgeni',
  sablonlar: 'Şablonlar — CV Röntgeni',
  sss: 'Sıkça Sorulan Sorular — CV Röntgeni',
};
const KEEP_HISTORY_KEY = 'cv_rontgeni_keep_history';
const REPO_URL = 'https://github.com/bbyaras/turkce-ats-uyumlu-cv-hazirla';

function readKeepHistoryPref(): boolean {
  try {
    return localStorage.getItem(KEEP_HISTORY_KEY) === '1';
  } catch {
    return false;
  }
}

function writeKeepHistoryPref(enabled: boolean): void {
  try {
    localStorage.setItem(KEEP_HISTORY_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore restricted/private storage errors
  }
}

function readHashSection(): NavSection {
  const hash = window.location.hash.replace(/^#/, '') as NavSection;
  return VALID_SECTIONS.includes(hash) ? hash : 'kontrol';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>(() => readHashSection());
  const [cvText, setCvText] = useState('');
  useEffect(() => {
    document.title = SECTION_TITLES[activeSection];
  }, [activeSection]);
  const [jobText, setJobText] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loadedDoc, setLoadedDoc] = useState<LoadedCvDocument | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const generationRef = useRef(0);
  // Varsayılan kapalı: CV metni ancak kullanıcı isterse tarayıcıda saklanır.
  const [keepHistory, setKeepHistory] = useState(() => readKeepHistoryPref());
  const keepHistoryRef = useRef(keepHistory);
  keepHistoryRef.current = keepHistory;
  const [savedSessions, setSavedSessions] = useState(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [restoredSourceLabel, setRestoredSourceLabel] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => setActiveSection(readHashSection());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = useCallback((section: NavSection) => {
    setActiveSection(section);
    if (window.location.hash !== `#${section}`) {
      window.history.replaceState(null, '', `#${section}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSetResult = useCallback((next: AnalysisResult | null) => {
    if (next === null) {
      generationRef.current++;
      setIsAnalyzing(false);
    }
    setResult(next);
  }, []);

  const handleRunAnalysis = useCallback(
    async (
      overrideCvText?: string,
      overrideJobText?: string,
      overrideFile?: File | null,
    ): Promise<boolean> => {
      const targetFile = overrideFile !== undefined ? overrideFile : selectedFile;
      const targetCvText = overrideCvText !== undefined ? overrideCvText : cvText;
      const targetJobText = overrideJobText !== undefined ? overrideJobText : jobText;

      if (!targetFile && !targetCvText.trim()) {
        setStatusMsg('Önce CV dosyası seç veya metni yapıştır.');
        return false;
      }

      const mine = ++generationRef.current;
      setIsAnalyzing(true);
      setStatusMsg('');
      try {
        const [analysisOutcome] = await Promise.all([
          runLocalCvAnalysis(targetFile, targetCvText, targetJobText),
          new Promise((resolve) => setTimeout(resolve, 260)),
        ]);
        if (mine !== generationRef.current) return false;
        setLoadedDoc(analysisOutcome.loadedDoc);
        setResult(analysisOutcome.result);
        setStatusMsg(analysisOutcome.status);
        setRestoredSourceLabel(null);
        setActiveSessionId(null);
        // Örnek CV kaydedilmez; üç yerden birini gerçek CV'den almasın.
        if (keepHistoryRef.current && (targetFile || targetCvText !== SAMPLE_CV_TR)) {
          const { sessions, saved } = saveAnalysisSession({
            sourceFileName: targetFile ? targetFile.name : null,
            fileExt: analysisOutcome.loadedDoc?.ext ?? 'md',
            // Dosyada metin kutusu boştur; saklanan metin analizin okuduğu satırlardır.
            cvText: targetFile ? analysisOutcome.result.lines.join('\n') : targetCvText,
            jobInputMode: 'content',
            jobText: targetJobText,
            jobUrl: '',
            result: analysisOutcome.result,
          });
          setSavedSessions(sessions);
          setActiveSessionId(saved.id);
        }
        return true;
      } catch (err) {
        if (mine !== generationRef.current) return false;
        setStatusMsg(formatAnalysisError(err, 'single'));
        return false;
      } finally {
        if (mine === generationRef.current) setIsAnalyzing(false);
      }
    },
    [cvText, jobText, selectedFile, keepHistory],
  );

  const handleRestoreSession = useCallback((session: SavedAnalysisSession) => {
    generationRef.current++; // süren bir analiz geri yüklenenin üstüne yazmasın
    setIsAnalyzing(false);
    setSelectedFile(null);
    setLoadedDoc(null);
    setCvText(session.cvText);
    setJobText(session.jobText);
    setPasteOpen(true);
    setResult(session.result);
    setActiveSessionId(session.id);
    setRestoredSourceLabel(session.sourceLabel);
    setStatusMsg(`Geri yüklendi: ${session.sourceLabel}`);
  }, []);

  const handleGlobalTrySample = useCallback(() => {
    setActiveSection('kontrol');
    if (window.location.hash !== '#kontrol') {
      window.history.replaceState(null, '', '#kontrol');
    }
    setSelectedFile(null);
    setLoadedDoc(null);
    setCvText(SAMPLE_CV_TR);
    setJobText(SAMPLE_JOB_TR);
    setPasteOpen(true);
    void handleRunAnalysis(SAMPLE_CV_TR, SAMPLE_JOB_TR, null);
  }, [handleRunAnalysis]);

  const handleLoadTemplateIntoAnalyzer = useCallback(
    (tpl: CvTemplateItem) => {
      setActiveSection('kontrol');
      if (window.location.hash !== '#kontrol') {
        window.history.replaceState(null, '', '#kontrol');
      }
      setSelectedFile(null);
      setLoadedDoc(null);
      setCvText(tpl.content);
      setPasteOpen(true);
      void handleRunAnalysis(tpl.content, jobText, null);
    },
    [handleRunAnalysis, jobText],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="atelier-canvas flex min-h-screen flex-col text-[#111C20]">
        <Header
          activeSection={activeSection}
          onNavigate={navigateTo}
          onTrySample={handleGlobalTrySample}
        />

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 sm:px-8 sm:py-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              {activeSection === 'kontrol' && (
                <AnalyzerSection
                  cvText={cvText}
                  setCvText={setCvText}
                  jobText={jobText}
                  setJobText={setJobText}
                  pasteOpen={pasteOpen}
                  setPasteOpen={setPasteOpen}
                  result={result}
                  setResult={handleSetResult}
                  loadedDoc={loadedDoc}
                  setLoadedDoc={setLoadedDoc}
                  selectedFile={selectedFile}
                  setSelectedFile={setSelectedFile}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                  onRunAnalysis={handleRunAnalysis}
                  isAnalyzing={isAnalyzing}
                  onNavigate={navigateTo}
                  restoredSourceLabel={restoredSourceLabel}
                  recentSessions={
                    <>
                      <label className="flex items-start gap-2.5 text-sm text-stone-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={keepHistory}
                          onChange={(e) => {
                            const next = e.target.checked;
                            keepHistoryRef.current = next;
                            setKeepHistory(next);
                            writeKeepHistoryPref(next);
                            if (!next) {
                              clearSavedSessions();
                              setSavedSessions([]);
                              setActiveSessionId(null);
                            }
                          }}
                          className="mt-0.5 h-4 w-4 accent-[#0F766E]"
                        />
                        <span>
                          Sonraki analizlerimi bu tarayıcıda sakla (son 3, CV metni dahil). Ortak bilgisayarda
                          işaretleme; işareti kaldırınca kayıtlı geçmiş de silinir.
                        </span>
                      </label>
                      <RecentSessionsBar
                        sessions={savedSessions}
                        activeSessionId={activeSessionId}
                        onRestore={handleRestoreSession}
                        onDelete={(id) => setSavedSessions(deleteSavedSession(id))}
                        onClearAll={() => {
                          clearSavedSessions();
                          setSavedSessions([]);
                        }}
                      />
                    </>
                  }
                />
              )}

              {activeSection === 'karsilastir' && <CompareSection />}

              {activeSection === 'rehber' && (
                <AtsGuideSection onGoToAnalyzer={() => navigateTo('kontrol')} />
              )}

              {activeSection === 'liste' && <ChecklistSection />}

              {activeSection === 'sss' && <FaqSection onGoToAnalyzer={() => navigateTo('kontrol')} />}

              {activeSection === 'sablonlar' && (
                <TemplatesSection onLoadIntoAnalyzer={handleLoadTemplateIntoAnalyzer} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="mt-12 border-t border-[#E5E0D5] bg-[#FBF9F5]/85">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-7 text-xs leading-relaxed text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="max-w-3xl">
              Puan ve bulgular bu aracın açık kurallarına dayanan bir tahmindir. ATS&apos;lerin
              ortak bir puanı yoktur; sonuç geçiş veya mülakat garantisi vermez. Bu sitede yapay
              zekâ kullanılmaz.{' '}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#0C2127] underline decoration-stone-300 underline-offset-2 transition-colors hover:text-[#0F766E] hover:decoration-[#0F766E]"
              >
                MIT lisansı (GitHub)
              </a>
              . Barış Berk Yaraş tarafından geliştirilmiştir.
            </p>
            <a
              href="mailto:barisberky@gmail.com?subject=CV%20R%C3%B6ntgeni"
              className="font-medium text-[#0C2127] transition-colors hover:text-[#0F766E] whitespace-nowrap shrink-0"
            >
              İletişim: barisberky@gmail.com
            </a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
