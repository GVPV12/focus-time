import { useState, useEffect } from 'react';
import type { Pinboard, PinboardType } from './lib/types';
import { loadPinboards, savePinboards, loadUser, saveUser, hasCompletedOnboarding } from './lib/storage';
import type { CompletedSession } from './lib/timerStorage';
import { calculateScore } from './lib/scoring';
import type { StatScores } from './lib/scoring';
import { LandingScreen }            from './components/screens/LandingScreen';
import { ChooseAvatarScreen }       from './components/screens/ChooseAvatarScreen';
import { ChooseAvatarAnimalScreen } from './components/screens/ChooseAvatarAnimalScreen';
import { MainViewScreen }           from './components/screens/MainViewScreen';
import { CreatePinboardTypeScreen } from './components/screens/CreatePinboardTypeScreen';
import { PinboardEditorScreen }     from './components/screens/PinboardEditorScreen';
import { TimerScreen }              from './components/screens/TimerScreen';
import { OverallScoreScreen }       from './components/screens/OverallScoreScreen';
import { RecordsScreen }            from './components/screens/RecordsScreen';

type Screen = 'landing' | 'choose-avatar' | 'choose-avatar-animal' | 'main-view' | 'create-pinboard-type' | 'pinboard-editor' | 'timer' | 'overall-score' | 'records';

function genId() { return Math.random().toString(36).slice(2); }

function FadeScreen({ children, screenKey }: { children: React.ReactNode; screenKey: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { const t = setTimeout(() => setVisible(true), 10); return () => clearTimeout(t); }, [screenKey]);
  return (
    <div key={screenKey} style={{ position: 'absolute', inset: 0, opacity: visible ? 1 : 0, transition: 'opacity 0.25s ease-in-out' }}>
      {children}
    </div>
  );
}

export default function App() {
  const [screen, setScreen]               = useState<Screen>(() => hasCompletedOnboarding() ? 'main-view' : 'landing');
  const [pinboards, setPinboards]         = useState<Pinboard[]>(loadPinboards);
  const [activePinboard, setActivePinboard] = useState<Pinboard | null>(null);
  const [lastSession, setLastSession]     = useState<CompletedSession | null>(null);
  const [lastScores, setLastScores]       = useState<StatScores | null>(null);

  const go = (s: Screen) => setScreen(s);

  const finishOnboarding = (avatarType: 'human' | 'animal' | 'default', avatarId: number) => {
    saveUser({ ...loadUser(), avatarType, avatarId });
    go('main-view');
  };
  const onOnboardingSkip        = () => finishOnboarding('default', 0);
  const onHumanAvatarSelect     = (avatarId: number) => finishOnboarding('human', avatarId);
  const onAnimalAvatarSelect    = (avatarId: number) => finishOnboarding('animal', avatarId);

  const onPinboardTypeSelect = (type: PinboardType, name: string) => {
    const pb: Pinboard = { id: genId(), name, type, items: [], createdAt: Date.now(), updatedAt: Date.now(), isActive: true };
    const updated = [...pinboards.map(p => ({ ...p, isActive: false })), pb];
    savePinboards(updated);
    setPinboards(updated);
    setActivePinboard(pb);
    go('pinboard-editor');
  };

  const onSavePinboard = (pb: Pinboard) => {
    setPinboards(prev => {
      const idx = prev.findIndex(p => p.id === pb.id);
      const next = [...prev];
      if (idx >= 0) next[idx] = pb; else next.push(pb);
      savePinboards(next);
      return next;
    });
    setActivePinboard(pb);
  };

  const onSessionComplete = (session: CompletedSession) => {
    const scores = calculateScore(session);

    // ── Update hearts & mood battery based on session ──────────────────────
    const user = loadUser();
    const MIN_FOCUS = 20 * 60; // 20 minutes in seconds
    const wasShort = session.focusDurationSeconds < MIN_FOCUS;

    // Hearts: lose one if the session was too short, or if STOP cut it short
    // (STOP is the penalty button; DONE finishes the session properly).
    const newHearts = (wasShort || session.wasStopped)
      ? Math.max(0, user.hearts - 1)
      : user.hearts;

    // Mood battery: happy=+10, neutral=0, bad=-15, bored=-10
    const moodDelta: Record<string, number> = { happy: 10, neutral: 0, bad: -15, bored: -10 };
    const delta = session.mood ? (moodDelta[session.mood] ?? 0) : 0;
    const newMoodBattery = Math.max(0, Math.min(100, user.moodBattery + delta));

    saveUser({ ...user, hearts: newHearts, moodBattery: newMoodBattery });
    // ───────────────────────────────────────────────────────────────────────

    setLastSession(session);
    setLastScores(scores);
    go('overall-score');
  };

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative', background: '#F7EFE3' }}>
      {screen === 'landing' && (
        <FadeScreen screenKey="landing">
          <LandingScreen onChooseAvatar={() => go('choose-avatar')} onSkip={onOnboardingSkip} />
        </FadeScreen>
      )}
      {screen === 'choose-avatar' && (
        <FadeScreen screenKey="choose-avatar">
          <ChooseAvatarScreen onSelect={onHumanAvatarSelect} onOther={() => go('choose-avatar-animal')} onSkip={onOnboardingSkip} />
        </FadeScreen>
      )}
      {screen === 'choose-avatar-animal' && (
        <FadeScreen screenKey="choose-avatar-animal">
          <ChooseAvatarAnimalScreen onSelect={onAnimalAvatarSelect} />
        </FadeScreen>
      )}
      {screen === 'main-view' && (
        <FadeScreen screenKey="main-view">
          <MainViewScreen
            onCreatePinboard={() => go('create-pinboard-type')}
            onStartTimer={() => go('timer')}
            onRecords={() => go('records')}
            hasPinboard={pinboards.length > 0}
          />
        </FadeScreen>
      )}
      {screen === 'create-pinboard-type' && (
        <FadeScreen screenKey="create-pinboard-type">
          <CreatePinboardTypeScreen onSelect={onPinboardTypeSelect} onBack={() => go('main-view')} />
        </FadeScreen>
      )}
      {screen === 'pinboard-editor' && activePinboard && (
        <FadeScreen screenKey="pinboard-editor">
          <PinboardEditorScreen pinboard={activePinboard} onSave={onSavePinboard} onBack={() => go('create-pinboard-type')} onDone={() => go('main-view')} />
        </FadeScreen>
      )}
      {screen === 'timer' && (
        <FadeScreen screenKey="timer">
          <TimerScreen pinboards={pinboards} onBack={() => go('main-view')} onSessionComplete={onSessionComplete} onCreatePinboard={() => go('create-pinboard-type')} />
        </FadeScreen>
      )}
      {screen === 'overall-score' && lastSession && lastScores && (
        <FadeScreen screenKey="overall-score">
          <OverallScoreScreen session={lastSession} scores={lastScores} onBack={() => go('main-view')} onViewRecords={() => go('records')} />
        </FadeScreen>
      )}
      {screen === 'records' && (
        <FadeScreen screenKey="records">
          <RecordsScreen onBack={() => go('main-view')} />
        </FadeScreen>
      )}
    </div>
  );
}
