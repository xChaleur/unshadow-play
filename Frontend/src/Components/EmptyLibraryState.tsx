import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ContentType, HotkeyAction } from '../Models/types';
import { useSettings } from '../Context/SettingsContext';
import { useSelectedMenu } from '../Context/SelectedMenuContext';
import { getKeyName } from './Settings/HotkeysSection';
import { formatBufferLength } from '../Utils/ContentFormat';
import { requestSettingsSection } from '../Utils/SettingsNavigation';
import Button from './Button';

interface EmptyLibraryStateProps {
  contentType: ContentType;
  Icon: LucideIcon;
}

interface EmptyCopy {
  title: string;
  body: ReactNode;
  action?: { label: string; section: string };
}

// Explains how recordings end up on this page, using the user's own capture mode and hotkeys
export default function EmptyLibraryState({ contentType, Icon }: EmptyLibraryStateProps) {
  const settings = useSettings();
  const { setSelectedMenu } = useSelectedMenu();

  const hotkey = (action: HotkeyAction) => {
    const binding = settings.keybindings.find(
      (k) => k.action === action && k.enabled && k.keys.length > 0,
    );
    return binding ? (
      <kbd className="kbd kbd-sm text-gray-200">{binding.keys.map(getKeyName).join(' + ')}</kbd>
    ) : null;
  };

  const bufferLength = formatBufferLength(settings.replayBufferDuration);
  const saveHotkey = hotkey(HotkeyAction.SaveReplayBuffer);

  const copy = ((): EmptyCopy => {
    if (contentType === 'Clip') {
      return {
        title: 'No clips yet',
        body: 'Open a replay, press Pick a part, drag the edges to the moment you want, then press Save as clip.',
      };
    }
    if (!settings.alwaysOnReplayBuffer && !settings.autoRecordGames) {
      return {
        title: 'Replays are off',
        body: 'Turn them on in the bottom left to start keeping the last moments of your game.',
      };
    }
    return {
      title: 'No replays yet',
      body: saveHotkey ? (
        <>
          Play something, then press {saveHotkey} right after a good moment. The last{' '}
          <span className="whitespace-nowrap">{bufferLength}</span> will show up here.
        </>
      ) : (
        'Set a save hotkey first, so you can keep a moment without leaving your game.'
      ),
      action: saveHotkey ? undefined : { label: 'Set a hotkey', section: 'hotkey' },
    };
  })();

  return (
    <div className="flex flex-col items-center pt-28 text-center">
      <Icon size={40} strokeWidth={1.5} className="mb-4 text-gray-500" />
      <h2 className="text-lg font-semibold text-gray-200">{copy.title}</h2>
      <p className="max-w-md mt-2 text-sm leading-relaxed text-gray-400 text-balance">
        {copy.body}
      </p>
      {copy.action && (
        <Button
          variant="primary"
          size="sm"
          className="mt-5"
          onClick={() => {
            requestSettingsSection(copy.action!.section);
            setSelectedMenu('Settings');
          }}
        >
          {copy.action.label}
        </Button>
      )}
    </div>
  );
}
