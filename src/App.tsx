import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Header, type NavSection } from './components/Header';
import { AnalyzerSection, runLocalCvAnalysis } from './components/AnalyzerSection';
import { AtsGuideSection } from './components/AtsGuideSection';
import { ChecklistSection } from './components/ChecklistSection';
import { TemplatesSection } from './components/TemplatesSection';
import { CompareSection } from './components/CompareSection';
import { FaqSection } from './components/FaqSection';
import { AboutSection } from './components/AboutSection';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { CvTemplateItem } from './data/content';
import type { AnalysisResult } from './engine/types';
import type { LoadedCvDocument } from './engine/fileLoader';
import {
  fetchJobPostingFromUrl,
  normalizeJobUrl,
  type FetchedJobResult,
  type JobInputMode,
} from './engine/jobUrlFetcher';
import {
  clearSavedSessions,
  deleteSavedSession,
  loadSavedSessions,
  saveAnalysisSession,
  type SavedAnalysisSession,
} from './engine/sessionHistory';
import { mapFirebaseAuthError, type ContactSubject } from './engine/accountValidation';
import {
  auth,
  createUserProfile,
  deleteCloudAnalysis,
  fetchCloudAnalyses,
  fetchUserProfile,
  signInWithGooglePopup,
  signOutAccount,
  submitContactMessageToCloud,
  syncAnalysisSessionToCloud,
  updateUserProfile,
  type CloudAnalysisSummary,
  type UserProfileRecord,
} from './firebase';

const VALID_SECTIONS: NavSection[] = [
  'kontrol',
  'karsilastir',
  'rehber',
  'liste',
  'sablonlar',
  'sss',
  'hakkimizda',
];
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

function readHashSection(): { section: NavSection; contactAnchor: boolean } {
  const raw = window.location.hash.replace(/^#/, '');
  if (raw === 'iletisim' || raw === 'bize-ulasin') {
    return { section: 'hakkimizda', contactAnchor: true };
  }
  return {
    section: VALID_SECTIONS.includes(raw as NavSection) ? (raw as NavSection) : 'kontrol',
    contactAnchor: false,
  };
}

function AppContent() {
  const initialRoute = readHashSection();
  const [activeSection, setActiveSection] = useState<NavSection>(initialRoute.section);
  const [scrollToContact, setScrollToContact] = useState(initialRoute.contactAnchor);

  // Analyzer state
  const [cvText, setCvText] = useState('');
  const [jobText, setJobText] = useState('');
  const [jobInputMode, setJobInputMode] = useState<JobInputMode>('content');
  const [jobUrl, setJobUrl] = useState('');
  const [isFetchingJobUrl, setIsFetchingJobUrl] = useState(false);
  const [fetchedJob, setFetchedJob] = useState<FetchedJobResult | null>(null);
  const [jobFetchError, setJobFetchError] = useState<{
    message: string;
    suggestPaste: boolean;
  } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loadedDoc, setLoadedDoc] = useState<LoadedCvDocument | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [savedSessions, setSavedSessions] = useState<SavedAnalysisSession[]>(() =>
    loadSavedSessions(),
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [restoredSourceLabel, setRestoredSourceLabel] = useState<string | null>(null);
  const generationRef = useRef(0);

  // Firebase Auth & Profile state
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [cloudAnalyses, setCloudAnalyses] = useState<CloudAnalysisSummary[]>([]);
  const pendingRegisterPrefillRef = useRef<{ displayName: string; targetRole: string } | null>(
    null,
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = readHashSection();
      setActiveSection(next.section);
      if (next.contactAnchor) setScrollToContact(true);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setNeedsProfileCompletion(false);
        setCloudAnalyses([]);
        return;
      }

      try {
        const existingProfile = await fetchUserProfile(nextUser.uid);
        if (existingProfile) {
          setProfile(existingProfile);
          setNeedsProfileCompletion(false);
          const remoteList = await fetchCloudAnalyses(nextUser.uid);
          setCloudAnalyses(remoteList);
          return;
        }

        // First-time user: if they came from Kayıt Ol with prefill, create profile immediately;
        // otherwise open the Kaydını Tamamla profile step.
        const prefill = pendingRegisterPrefillRef.current;
        pendingRegisterPrefillRef.current = null;
        if (prefill) {
          const created = await createUserProfile(nextUser, {
            displayName: prefill.displayName || nextUser.displayName || 'CV Röntgeni Üyesi',
            targetRole: prefill.targetRole,
          });
          setProfile(created);
          setNeedsProfileCompletion(false);
          setAuthModalOpen(false);
        } else {
          setProfile(null);
          setNeedsProfileCompletion(true);
          setAuthModalTab('profile');
          setAuthModalOpen(true);
        }
      } catch (err) {
        console.error('Profil yükleme hatası:', err);
      }
    });
    return unsubscribe;
  }, []);

  const navigateTo = useCallback((section: NavSection) => {
    setActiveSection(section);
    setScrollToContact(false);
    if (window.location.hash !== `#${section}`) {
      window.history.replaceState(null, '', `#${section}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToContact = useCallback(() => {
    setActiveSection('hakkimizda');
    setScrollToContact(true);
    if (window.location.hash !== '#iletisim') {
      window.history.replaceState(null, '', '#iletisim');
    }
  }, []);

  const openAuthModal = useCallback((tab: AuthModalTab) => {
    setAuthError('');
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const handleGoogleAuth = useCallback(
    async (prefill?: { displayName: string; targetRole: string }) => {
      setAuthLoading(true);
      setAuthError('');
      pendingRegisterPrefillRef.current = prefill ?? null;
      try {
        const signedInUser = await signInWithGooglePopup();
        const existingProfile = await fetchUserProfile(signedInUser.uid);
        if (existingProfile) {
          pendingRegisterPrefillRef.current = null;
          setProfile(existingProfile);
          setNeedsProfileCompletion(false);
          setAuthModalOpen(false);
        }
      } catch (err) {
        pendingRegisterPrefillRef.current = null;
        setAuthError(mapFirebaseAuthError(err));
      } finally {
        setAuthLoading(false);
      }
    },
    [],
  );

  const handleCompleteProfile = useCallback(
    async (input: { displayName: string; targetRole: string }) => {
      if (!user) return;
      const created = await createUserProfile(user, input);
      setProfile(created);
      setNeedsProfileCompletion(false);
      // Sync existing local sessions to cloud once profile exists
      for (const localSession of savedSessions.slice(0, 3)) {
        try {
          await syncAnalysisSessionToCloud(user.uid, localSession);
        } catch {
          // Non-fatal sync error
        }
      }
      try {
        setCloudAnalyses(await fetchCloudAnalyses(user.uid));
      } catch {
        // Ignore refresh error
      }
    },
    [savedSessions, user],
  );

  const handleUpdateProfile = useCallback(
    async (input: { displayName: string; targetRole: string }) => {
      if (!user) return;
      await updateUserProfile(user.uid, {
        displayName: input.displayName,
        targetRole: input.targetRole,
        photoURL: user.photoURL ?? '',
      });
      setProfile((prev) =>
        prev
          ? { ...prev, displayName: input.displayName, targetRole: input.targetRole }
          : {
              uid: user.uid,
              displayName: input.displayName,
              email: user.email ?? '',
              photoURL: user.photoURL ?? '',
              targetRole: input.targetRole,
            },
      );
    },
    [user],
  );

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setProfile(null);
    setCloudAnalyses([]);
    setNeedsProfileCompletion(false);
    setAuthModalOpen(false);
  }, []);

  const handleFetchJobUrl = useCallback(
    async (rawUrl?: string): Promise<FetchedJobResult | null> => {
      const targetUrl = rawUrl !== undefined ? rawUrl : jobUrl;
      setIsFetchingJobUrl(true);
      setJobFetchError(null);
      setResult(null);
      try {
        const outcome = await fetchJobPostingFromUrl(targetUrl);
        if (outcome.ok) {
          setFetchedJob(outcome);
          setJobUrl(outcome.sourceUrl);
          return outcome;
        }
        setFetchedJob(null);
        setJobFetchError({ message: outcome.error, suggestPaste: outcome.suggestPaste });
        return null;
      } finally {
        setIsFetchingJobUrl(false);
      }
    },
    [jobUrl],
  );

  const handleRunAnalysis = useCallback(
    async (overrideCvText?: string, overrideJobText?: string, overrideFile?: File | null) => {
      const targetFile = overrideFile !== undefined ? overrideFile : selectedFile;
      const targetCvText = overrideCvText !== undefined ? overrideCvText : cvText;

      if (!targetFile && !targetCvText.trim()) {
        setStatusMsg('Önce CV dosyası seç veya metni yapıştır.');
        return;
      }

      let targetJobText = overrideJobText !== undefined ? overrideJobText : '';
      if (overrideJobText === undefined) {
        if (jobInputMode === 'content') {
          targetJobText = jobText;
        } else if (jobUrl.trim()) {
          const normalized = normalizeJobUrl(jobUrl);
          if (normalized.ok && fetchedJob && fetchedJob.sourceUrl === normalized.url) {
            targetJobText = fetchedJob.text;
          } else {
            const loaded = await handleFetchJobUrl(jobUrl);
            if (!loaded) {
              setStatusMsg(
                'İlan bağlantısı okunamadı. Bağlantıyı düzelt veya İçerik sekmesine geç.',
              );
              return;
            }
            targetJobText = loaded.text;
          }
        }
      }

      const mine = ++generationRef.current;
      setIsAnalyzing(true);
      setStatusMsg('');
      try {
        const [analysisOutcome] = await Promise.all([
          runLocalCvAnalysis(targetFile, targetCvText, targetJobText),
          new Promise((resolve) => setTimeout(resolve, 260)),
        ]);
        if (mine !== generationRef.current) return;
        setLoadedDoc(analysisOutcome.loadedDoc);
        setResult(analysisOutcome.result);
        setStatusMsg(analysisOutcome.status);
        setRestoredSourceLabel(null);

        const effectiveJobMode: JobInputMode =
          overrideJobText !== undefined ? 'content' : jobInputMode;
        const effectiveJobUrl =
          overrideJobText !== undefined || effectiveJobMode !== 'link' ? '' : jobUrl.trim();
        const { sessions: nextSessions, saved } = saveAnalysisSession({
          sourceFileName: targetFile ? targetFile.name : null,
          fileExt: analysisOutcome.loadedDoc?.ext ?? 'md',
          cvText: targetCvText.trim()
            ? targetCvText
            : analysisOutcome.result.lines.join('\n'),
          jobInputMode: effectiveJobMode,
          jobText: targetJobText,
          jobUrl: effectiveJobUrl,
          result: analysisOutcome.result,
        });
        setSavedSessions(nextSessions);
        setActiveSessionId(saved.id);

        if (user && profile) {
          void syncAnalysisSessionToCloud(user.uid, saved)
            .then(() => fetchCloudAnalyses(user.uid))
            .then((list) => setCloudAnalyses(list))
            .catch(() => {
              // Keep local save intact even if cloud sync fails offline
            });
        }
      } catch (err) {
        if (mine !== generationRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatusMsg(
          `Analiz yapılamadı: dosya bozuk veya şifreli olabilir. ${msg.trim().split('\n').pop()}`,
        );
      } finally {
        if (mine === generationRef.current) setIsAnalyzing(false);
      }
    },
    [cvText, fetchedJob, handleFetchJobUrl, jobInputMode, jobText, jobUrl, profile, selectedFile, user],
  );

  const handleRestoreSession = useCallback((session: SavedAnalysisSession) => {
    setActiveSection('kontrol');
    if (window.location.hash !== '#kontrol') {
      window.history.replaceState(null, '', '#kontrol');
    }
    setSelectedFile(null);
    setLoadedDoc(null);
    setCvText(session.cvText);
    setPasteOpen(true);

    if (session.jobInputMode === 'link' && session.jobUrl) {
      setJobInputMode('link');
      setJobUrl(session.jobUrl);
      setJobText(session.jobText);
      setJobFetchError(null);
      let hostname = '';
      try {
        hostname = new URL(session.jobUrl).hostname.replace(/^www\./, '');
      } catch {
        hostname = session.jobUrl;
      }
      const wordCount = session.jobText.trim()
        ? session.jobText.trim().split(/\s+/).length
        : 0;
      setFetchedJob(
        session.jobText.trim()
          ? {
              ok: true,
              sourceUrl: session.jobUrl,
              hostname,
              title: session.jobPreview || null,
              text: session.jobText,
              wordCount,
            }
          : null,
      );
    } else {
      setJobInputMode('content');
      setJobUrl('');
      setFetchedJob(null);
      setJobFetchError(null);
      setJobText(session.jobText);
    }

    setResult(session.result);
    setActiveSessionId(session.id);
    setRestoredSourceLabel(session.sourceLabel);
    setStatusMsg(`Kayıtlı analiz yüklendi: ${session.sourceLabel}`);
  }, []);

  const handleDeleteSession = useCallback(
    (sessionId: string) => {
      const next = deleteSavedSession(sessionId);
      setSavedSessions(next);
      setActiveSessionId((prev) => (prev === sessionId ? null : prev));
      if (user && profile) {
        void deleteCloudAnalysis(user.uid, sessionId)
          .then(() => fetchCloudAnalyses(user.uid))
          .then((list) => setCloudAnalyses(list))
          .catch(() => {});
      }
    },
    [profile, user],
  );

  const handleClearSessions = useCallback(() => {
    const prevIds = savedSessions.map((s) => s.id);
    clearSavedSessions();
    setSavedSessions([]);
    setActiveSessionId(null);
    if (user && profile) {
      void Promise.all(prevIds.map((id) => deleteCloudAnalysis(user.uid, id).catch(() => {}))).then(
        () => setCloudAnalyses([]),
      );
    }
  }, [profile, savedSessions, user]);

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
      const activeJob = jobInputMode === 'content' ? jobText : (fetchedJob?.text ?? '');
      void handleRunAnalysis(tpl.content, activeJob, null);
    },
    [fetchedJob, handleRunAnalysis, jobInputMode, jobText],
  );

  const handleSubmitCloudMessage = useCallback(
    async (input: {
      name: string;
      email: string;
      subject: ContactSubject;
      message: string;
    }) => {
      if (!user) {
        throw new Error('Mesaj göndermek için oturum gerekli.');
      }
      return submitContactMessageToCloud(user.uid, input);
    },
    [user],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="atelier-canvas flex min-h-screen flex-col text-[#111C20]">
        <Header
          activeSection={activeSection}
          onNavigate={navigateTo}
          user={user}
          profile={profile}
          authReady={authReady}
          onOpenAuth={openAuthModal}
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
                  jobInputMode={jobInputMode}
                  setJobInputMode={setJobInputMode}
                  jobUrl={jobUrl}
                  setJobUrl={setJobUrl}
                  isFetchingJobUrl={isFetchingJobUrl}
                  fetchedJob={fetchedJob}
                  setFetchedJob={setFetchedJob}
                  jobFetchError={jobFetchError}
                  setJobFetchError={setJobFetchError}
                  onFetchJobUrl={handleFetchJobUrl}
                  pasteOpen={pasteOpen}
                  setPasteOpen={setPasteOpen}
                  result={result}
                  setResult={setResult}
                  loadedDoc={loadedDoc}
                  setLoadedDoc={setLoadedDoc}
                  selectedFile={selectedFile}
                  setSelectedFile={setSelectedFile}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                  onRunAnalysis={handleRunAnalysis}
                  isAnalyzing={isAnalyzing}
                  onNavigate={navigateTo}
                  savedSessions={savedSessions}
                  activeSessionId={activeSessionId}
                  restoredSourceLabel={restoredSourceLabel}
                  onRestoreSession={handleRestoreSession}
                  onDeleteSession={handleDeleteSession}
                  onClearSessions={handleClearSessions}
                />
              )}

              {activeSection === 'karsilastir' && <CompareSection />}

              {activeSection === 'rehber' && (
                <AtsGuideSection onGoToAnalyzer={() => navigateTo('kontrol')} />
              )}

              {activeSection === 'liste' && <ChecklistSection />}

              {activeSection === 'sablonlar' && (
                <TemplatesSection onLoadIntoAnalyzer={handleLoadTemplateIntoAnalyzer} />
              )}

              {activeSection === 'sss' && (
                <FaqSection
                  onGoToContact={navigateToContact}
                  onGoToAnalyzer={() => navigateTo('kontrol')}
                />
              )}

              {activeSection === 'hakkimizda' && (
                <AboutSection
                  user={user}
                  profile={profile}
                  scrollToContact={scrollToContact}
                  onContactScrolled={() => setScrollToContact(false)}
                  onSubmitCloudMessage={handleSubmitCloudMessage}
                  onOpenAuth={(tab) => openAuthModal(tab)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="mt-12 border-t border-[#E5E0D5] bg-[#FBF9F5]/85">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-7 text-xs leading-relaxed text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="max-w-2xl">
              Puan ve bulgular bu aracın açık kurallarına dayanan bir tahmindir. ATS&apos;lerin
              ortak bir puanı yoktur; sonuç geçiş veya mülakat garantisi vermez. Bu sitede yapay
              zekâ kullanılmaz.
            </p>
            <nav aria-label="Alt bilgi bağlantıları" className="flex flex-wrap items-center gap-5 shrink-0">
              <a
                href="#sss"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('sss');
                }}
                className="font-medium text-[#0C2127] transition-colors hover:text-[#0F766E] whitespace-nowrap"
              >
                SSS
              </a>
              <a
                href="#hakkimizda"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('hakkimizda');
                }}
                className="font-medium text-[#0C2127] transition-colors hover:text-[#0F766E] whitespace-nowrap"
              >
                Hakkımızda
              </a>
              <a
                href="#iletisim"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToContact();
                }}
                className="font-medium text-[#0F766E] transition-colors hover:text-[#115E59] whitespace-nowrap"
              >
                Bize Ulaşın
              </a>
            </nav>
          </div>
        </footer>

        <AuthModal
          open={authModalOpen}
          initialTab={authModalTab}
          user={user}
          profile={profile}
          needsProfileCompletion={needsProfileCompletion}
          authLoading={authLoading}
          authError={authError}
          cloudSessionCount={cloudAnalyses.length}
          onClose={() => setAuthModalOpen(false)}
          onGoogleAuth={handleGoogleAuth}
          onCompleteProfile={handleCompleteProfile}
          onUpdateProfile={handleUpdateProfile}
          onSignOut={handleSignOut}
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
