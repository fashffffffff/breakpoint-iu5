import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { TopBar, type NavSection } from './components/TopBar';
import { ALL_CASES, PRACTICE_PROBLEMS, getCaseById } from './data';
import type { Subject } from './data/types';
import { AboutPage, type BeforeInstallPromptEvent } from './pages/AboutPage';
import { DebugPage } from './pages/DebugPage';
import { ExamsPage, type ExamChallenge } from './pages/ExamsPage';
import { HomePage } from './pages/HomePage';
import { PracticePage } from './pages/PracticePage';
import { TheoryPage } from './pages/TheoryPage';
import { playTone } from './platform/sound';
import {
  getExamBestScores,
  getProjectorMode,
  getSolvedCases,
  getSolvedProblems,
  getSoundEnabled,
  getStudiedTheory,
  markCaseSolved,
  markProblemSolved,
  saveExamBestScore,
  setProjectorMode,
  setSoundEnabled,
  toggleStudiedTheory,
} from './platform/storage';
import { initTelegramApp, syncTelegramBackButton } from './platform/telegram';

type PracticeTab = 'debugger' | 'problems' | 'blitz';

type AppRoute =
  | { section: 'home' }
  | { section: 'theory'; topicId?: string }
  | { section: 'practice'; tab?: PracticeTab; subject: 'all' | Subject; problemId?: string }
  | { section: 'debug'; caseId: string }
  | { section: 'exams'; challenge?: ExamChallenge }
  | { section: 'about' };

function parseSubjectParam(raw: string | null): 'all' | Subject {
  return raw === 'math' || raw === 'physics' ? raw : 'all';
}

/** A malformed "%" in a shared link must not crash the whole app. */
function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseHashRoute(rawHash: string): AppRoute {
  const withoutLeadingHash = rawHash.replace(/^#/, '');
  // Telegram appends #tgWebAppData=... (or &tgWebAppData=...) onto WebApp URLs
  const cleaned = withoutLeadingHash
    .split(/#tgWebApp/i)[0]
    .replace(/(?:^|[&?])tgWebApp[^#]*/gi, '');
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const path = safeDecode(pathPart.startsWith('/') ? pathPart : `/${pathPart}`);

  if (path === '/' || path === '') {
    return { section: 'home' };
  }

  if (path === '/theory') {
    return { section: 'theory' };
  }

  if (path.startsWith('/theory/')) {
    const topicId = path.slice('/theory/'.length).replace(
      /\/+$/,
      ''
    );
    return topicId ? { section: 'theory', topicId } : { section: 'theory' };
  }

  if (path === '/practice') {
    const params = new URLSearchParams(queryPart);
    const rawTab = params.get('tab');
    const tab: PracticeTab | undefined =
      rawTab === 'debugger' || rawTab === 'problems' || rawTab === 'blitz'
        ? rawTab
        : undefined;
    const subject = parseSubjectParam(params.get('subject'));
    const problemId = params.get('problem') ?? undefined;
    return {
      section: 'practice',
      tab: tab ?? (problemId ? 'problems' : undefined),
      subject,
      problemId,
    };
  }

  if (path === '/blitz') {
    const params = new URLSearchParams(queryPart);
    const subject = parseSubjectParam(params.get('subject'));
    return { section: 'practice', tab: 'blitz', subject };
  }

  if (path === '/cases') {
    const params = new URLSearchParams(queryPart);
    const subject = parseSubjectParam(params.get('subject'));
    return { section: 'practice', tab: 'debugger', subject };
  }

  if (path.startsWith('/debug/')) {
    const caseId = path.slice('/debug/'.length).replace(
      /\/+$/,
      ''
    );
    if (caseId) {
      return { section: 'debug', caseId };
    }
  }

  if (path === '/exams') {
    const params = new URLSearchParams(queryPart);
    const ticketId = params.get('challenge')?.trim();
    const targetRaw = Number(params.get('target'));
    const timeRaw = Number(params.get('time'));
    const fromName = params.get('from')?.trim() || undefined;
    const challenge: ExamChallenge | undefined =
      ticketId && Number.isFinite(targetRaw) && Number.isFinite(timeRaw)
        ? {
            ticketId,
            targetScore: Math.max(0, Math.min(100, Math.round(targetRaw))),
            targetTimeSec: Math.max(1, Math.round(timeRaw)),
            fromName,
          }
        : undefined;
    return { section: 'exams', challenge };
  }

  if (path === '/about') {
    return { section: 'about' };
  }

  return { section: 'home' };
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '#/')
  );
  const [solvedIds, setSolvedIds] = useState<string[]>(() => getSolvedCases());
  const [studiedTheoryIds, setStudiedTheoryIds] = useState<string[]>(() =>
    getStudiedTheory()
  );
  const [solvedProblemIds, setSolvedProblemIds] = useState<string[]>(() =>
    getSolvedProblems()
  );
  const [examBestScores, setExamBestScores] = useState<Record<string, number>>(
    () => getExamBestScores()
  );
  const [soundEnabled, setSoundState] = useState<boolean>(() => getSoundEnabled());
  const [projectorMode, setProjectorState] = useState<boolean>(() => getProjectorMode());
  const [isTelegram, setIsTelegram] = useState(false);
  const [userFirstName, setUserFirstName] = useState<string | undefined>(undefined);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );

  const navigate = useCallback((targetHash: string) => {
    const normalized = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
    if (window.location.hash === normalized) {
      setRoute(parseHashRoute(normalized));
      return;
    }
    window.location.hash = normalized;
  }, []);

  // Sync hash changes
  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Init Telegram Mini App & jump to startParam if valid
  useEffect(() => {
    const info = initTelegramApp();
    setIsTelegram(info.isTelegram);
    setUserFirstName(info.userFirstName);

    if (!info.startParam) return;

    let target: string | null = null;
    const challengeMatch = /^challenge_([a-z0-9-]+)_(\d+)_(\d+)$/i.exec(info.startParam);
    if (challengeMatch) {
      const [, ticketId, score, sec] = challengeMatch;
      target = `#/exams?challenge=${encodeURIComponent(ticketId)}&target=${score}&time=${sec}`;
    } else if (info.startParam === 'theory') {
      target = '#/theory';
    } else if (info.startParam === 'practice') {
      target = '#/practice';
    } else if (info.startParam === 'blitz') {
      target = '#/practice?tab=blitz';
    } else if (info.startParam === 'exams') {
      target = '#/exams';
    } else if (getCaseById(info.startParam)) {
      target = `#/debug/${info.startParam}`;
    }

    if (target && window.location.hash !== target) {
      window.location.hash = target;
    }
  }, []);

  // Apply projector mode class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('projector-mode', projectorMode);
  }, [projectorMode]);

  // Sync Telegram BackButton with current route
  useEffect(() => {
    const showBack = route.section !== 'home';
    return syncTelegramBackButton(showBack, () => {
      if (route.section === 'debug') {
        navigate('#/practice');
      } else if (route.section === 'theory' && route.topicId) {
        navigate('#/theory');
      } else {
        navigate('#/');
      }
    });
  }, [route, navigate]);

  // Capture PWA beforeinstallprompt globally
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) {
        playTone('click');
      }
      return next;
    });
  }, []);

  const handleToggleProjector = useCallback(() => {
    setProjectorState((prev) => {
      const next = !prev;
      setProjectorMode(next);
      return next;
    });
  }, []);

  const handleMarkSolved = useCallback((caseId: string) => {
    setSolvedIds(markCaseSolved(caseId));
  }, []);

  const handleToggleStudiedTheory = useCallback((topicId: string) => {
    setStudiedTheoryIds(toggleStudiedTheory(topicId));
  }, []);

  const handleMarkProblemSolved = useCallback((problemId: string) => {
    setSolvedProblemIds(markProblemSolved(problemId));
  }, []);

  const handleSaveExamScore = useCallback((ticketId: string, score: number) => {
    setExamBestScores(saveExamBestScore(ticketId, score));
  }, []);

  const handleTriggerInstall = useCallback(async () => {
    if (!installPrompt) return false;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      return choice.outcome === 'accepted';
    } catch {
      return false;
    }
  }, [installPrompt]);

  const activeSection: NavSection =
    route.section === 'debug' ? 'practice' : route.section;

  const totalPracticeCount = ALL_CASES.length + PRACTICE_PROBLEMS.length;
  const solvedPracticeCount = solvedIds.length + solvedProblemIds.length;
  const allSolved = totalPracticeCount > 0 && solvedPracticeCount >= totalPracticeCount;

  return (
    <div className="blueprint-shell">
      <TopBar
        activeSection={activeSection}
        allSolved={allSolved}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onNavigate={navigate}
      />

      <main className="bp-container">
        {route.section === 'home' && (
          <HomePage
            studiedTheoryCount={studiedTheoryIds.length}
            solvedPracticeCount={solvedPracticeCount}
            totalPracticeCount={totalPracticeCount}
            completedExamsCount={Object.keys(examBestScores).length}
            heroFallbackCaseId={ALL_CASES[0]?.id ?? 'math-equiv-sum'}
            onNavigate={navigate}
          />
        )}

        {route.section === 'theory' && (
          <TheoryPage
            topicId={route.topicId}
            studiedIds={studiedTheoryIds}
            onToggleStudied={handleToggleStudiedTheory}
            onNavigate={navigate}
          />
        )}

        {route.section === 'practice' && (
          <PracticePage
            initialTab={route.tab}
            initialSubject={route.subject}
            initialProblemId={route.problemId}
            solvedCaseIds={solvedIds}
            solvedProblemIds={solvedProblemIds}
            onMarkProblemSolved={handleMarkProblemSolved}
            onNavigate={navigate}
          />
        )}

        {route.section === 'debug' && (
          <DebugPage
            key={route.caseId}
            caseId={route.caseId}
            solvedIds={solvedIds}
            onMarkSolved={handleMarkSolved}
            onNavigate={navigate}
          />
        )}

        {route.section === 'exams' && (
          <ExamsPage
            examBestScores={examBestScores}
            onSaveExamScore={handleSaveExamScore}
            onNavigate={navigate}
            challenge={route.challenge}
            userFirstName={userFirstName}
            onClearChallenge={() => navigate('#/exams')}
          />
        )}

        {route.section === 'about' && (
          <AboutPage
            projectorMode={projectorMode}
            onToggleProjector={handleToggleProjector}
            installPrompt={installPrompt}
            onTriggerInstall={handleTriggerInstall}
            isTelegram={isTelegram}
          />
        )}
      </main>

      <BottomNav activeSection={activeSection} onNavigate={navigate} />
    </div>
  );
}

export default App;
