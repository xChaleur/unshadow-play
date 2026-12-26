import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { HotkeyAction } from '../Models/types';
import { useAppState } from '../Context/AppStateContext';
import { useSettings, useSettingsUpdater } from '../Context/SettingsContext';
import { sendMessageToBackend } from '../Utils/MessageUtils';
import { formatBufferLength } from '../Utils/ContentFormat';
import { requestSettingsSection, showSettingsSection } from '../Utils/SettingsNavigation';
import { getKeyName } from './Settings/HotkeysSection';

type SaveState = 'idle' | 'saving' | 'saved';

// Shows whether a replay can be saved right now, and saves one
export default function ReplayStatus({ onOpenSettings }: { onOpenSettings: () => void }) {
  const settings = useSettings();
  const updateSettings = useSettingsUpdater();
  const { alwaysOnBufferActive, recording, hasLoadedObs } = useAppState();
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const isRunning = alwaysOnBufferActive || (!!recording && settings.recordingMode !== 'Session');
  const length = formatBufferLength(settings.replayBufferDuration);
  const hotkey = settings.keybindings.find(
    (k) => k.action === HotkeyAction.SaveReplayBuffer && k.enabled && k.keys.length > 0,
  );

  useEffect(() => {
    const onMessage = (event: Event) => {
      const { method } = (event as CustomEvent<{ method: string }>).detail;
      if (method === 'ReplayBufferSaveStarted') setSaveState('saving');
      if (method === 'ReplayBufferSaved') setSaveState('saved');
    };
    window.addEventListener('websocket-message', onMessage);
    return () => window.removeEventListener('websocket-message', onMessage);
  }, []);

  useEffect(() => {
    if (saveState === 'idle') return;
    // A failed save sends no message here, so "saving" also times out
    const timer = setTimeout(() => setSaveState('idle'), saveState === 'saved' ? 2000 : 15000);
    return () => clearTimeout(timer);
  }, [saveState]);

  const changeHotkey = () => {
    if (showSettingsSection('hotkey', 'smooth')) return;
    requestSettingsSection('hotkey');
    onOpenSettings();
  };

  if (!hasLoadedObs) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-400">
        <span className="loading loading-spinner loading-xs" />
        Getting ready...
      </div>
    );
  }

  if (!isRunning && !settings.alwaysOnReplayBuffer) {
    return (
      <div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="h-2 w-2 rounded-full bg-gray-500" />
          Replays are off
        </div>
        <button
          className="btn btn-primary btn-sm h-9 w-full mt-3"
          onClick={() => updateSettings({ alwaysOnReplayBuffer: true })}
        >
          Turn on
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 text-sm font-medium">
        <span className={`h-2 w-2 rounded-full ${isRunning ? 'bg-primary' : 'bg-warning'}`} />
        {isRunning ? 'Ready' : 'Not running'}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-gray-400">
        {!isRunning ? (
          'Trying to start. If this stays, restart the app.'
        ) : hotkey ? (
          <>
            Press <span className="text-gray-200">{hotkey.keys.map(getKeyName).join(' + ')}</span>{' '}
            to save the last {length}.
          </>
        ) : (
          `Keeping the last ${length}. Your save hotkey is off.`
        )}{' '}
        {isRunning && (
          <button
            className="text-primary cursor-pointer hover:underline"
            aria-label="Change the save hotkey"
            onClick={changeHotkey}
          >
            {hotkey ? 'Change' : 'Set one'}
          </button>
        )}
      </p>
      <button
        className="btn btn-sm h-9 w-full mt-3 bg-base-100 border-base-400 font-medium hover:text-primary"
        disabled={!isRunning || saveState === 'saving'}
        onClick={() => sendMessageToBackend('SaveReplay')}
      >
        <Save size={15} />
        {saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save replay'}
      </button>
    </div>
  );
}
