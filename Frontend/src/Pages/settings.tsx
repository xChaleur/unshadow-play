import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Volume2, VolumeX } from 'lucide-react';
import { useSettings, useSettingsUpdater } from '../Context/SettingsContext';
import { useAppState } from '../Context/AppStateContext';
import { useScroll } from '../Context/ScrollContext';
import { useModal } from '../Context/ModalContext';
import {
  CloseButtonAction,
  GpuVendor,
  HotkeyAction,
  StartupWindowMode,
  VideoQualityPreset,
} from '../Models/types';
import { sendMessageToBackend } from '../Utils/MessageUtils';
import { formatBufferLength } from '../Utils/ContentFormat';
import { getRequestedSettingsSection, showSettingsSection } from '../Utils/SettingsNavigation';
import ConfirmationModal from '../Components/ConfirmationModal';
import DropdownSelect, { DropdownItem } from '../Components/DropdownSelect';
import RangeSlider from '../Components/RangeSlider';
import BitrateInput from '../Components/Settings/BitrateInput';
import HevcExtensionWarning, { isHevcEncoder } from '../Components/HevcExtensionWarning';
import HotkeysSection from '../Components/Settings/HotkeysSection';
import PendingRecordingSettingsBanner from '../Components/Settings/PendingRecordingSettingsBanner';
import ReplayNameSetting from '../Components/Settings/ReplayNameSetting';
import UpdateRow from '../Components/Settings/UpdateRow';
import { useUpdate } from '../Context/UpdateContext';
import { Group, Row, ToggleRow } from '../Components/Settings/Rows';

const LENGTHS = [15, 30, 60, 120, 300, 600];
const STORAGE_LIMITS = [50, 100, 250, 500, 1000];
const MAX_BUFFER_MB = 5000;

function Select({
  items,
  value,
  onChange,
  wide = false,
}: {
  items: DropdownItem[];
  value: string | undefined;
  onChange: (value: string) => void;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'w-72' : 'w-44'}>
      <DropdownSelect
        items={items}
        value={value}
        onChange={onChange}
        buttonClassName="btn h-9 min-h-9 w-full justify-between bg-base-100 border-base-400"
      />
    </div>
  );
}

export default function Settings() {
  const settings = useSettings();
  const { fromStore } = useUpdate();
  const updateSettings = useSettingsUpdater();
  const appState = useAppState();
  const { openModal, closeModal } = useModal();
  const { scrollPositions, setScrollPosition } = useScroll();
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTopRef = useRef(scrollPositions.settings);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [draggingVolume, setDraggingVolume] = useState<number | null>(null);

  useLayoutEffect(() => {
    const requested = getRequestedSettingsSection();
    if (!(requested && showSettingsSection(requested)) && containerRef.current)
      containerRef.current.scrollTop = scrollTopRef.current;
    return () => setScrollPosition('settings', scrollTopRef.current);
  }, [setScrollPosition]);

  // A replay that outgrows its memory limit gets cut short, so the limit follows the length and quality
  const topBitrate =
    settings.rateControl === 'CBR'
      ? settings.bitrate
      : settings.rateControl === 'VBR'
        ? settings.maxBitrate
        : 100;
  const neededMb = Math.ceil(((topBitrate * settings.replayBufferDuration) / 8) * 1.2);
  const bufferMb = Math.min(MAX_BUFFER_MB, Math.max(1000, neededMb));
  useEffect(() => {
    if (settings.replayBufferMaxSize < bufferMb) updateSettings({ replayBufferMaxSize: bufferMb });
  }, [bufferMb, settings.replayBufferMaxSize, updateSettings]);

  const lengths = [...new Set([...LENGTHS, settings.replayBufferDuration])].sort((a, b) => a - b);
  const ramText =
    neededMb >= 1000
      ? `${(neededMb / 1000).toFixed(1)} GB`
      : `${Math.round(neededMb / 10) * 10} MB`;

  const mic = settings.inputDevices[0];
  const micItems: DropdownItem[] = [
    { value: 'off', label: 'Off' },
    { value: 'default', label: 'Windows default' },
    ...appState.inputDevices.map((d) => ({ value: d.id, label: d.name })),
  ];
  const setMic = (id: string) =>
    updateSettings({
      inputDevices:
        id === 'off'
          ? []
          : [
              {
                id,
                name: appState.inputDevices.find((d) => d.id === id)?.name ?? 'Default Device',
                volume: mic?.volume ?? 1,
                noiseSuppression: mic ? mic.noiseSuppression : true,
              },
            ],
    });

  const speaker = settings.outputDevices[0];
  const setSpeaker = (id: string) =>
    updateSettings({
      outputDevices:
        id === 'off'
          ? []
          : [
              {
                id,
                name: appState.outputDevices.find((d) => d.id === id)?.name ?? 'Default Device',
                volume: speaker?.volume ?? 1,
              },
            ],
    });

  const limits = settings.unlimitedStorage
    ? STORAGE_LIMITS
    : [...new Set([...STORAGE_LIMITS, settings.storageLimit])].sort((a, b) => a - b);
  const setStorageLimit = (value: string) => {
    if (value === 'never') {
      updateSettings({ unlimitedStorage: true });
      return;
    }
    const limit = Number(value);
    const apply = () => updateSettings({ unlimitedStorage: false, storageLimit: limit });
    if (appState.currentFolderSizeGb <= limit) {
      apply();
      return;
    }
    openModal(
      <ConfirmationModal
        title="This would delete replays"
        description={`Your save folder already holds ${appState.currentFolderSizeGb.toFixed(0)} GB, which is over ${limit} GB. Your oldest replays from this app would be deleted to make room.`}
        confirmText="Delete oldest"
        onConfirm={() => {
          apply();
          closeModal();
        }}
        onCancel={closeModal}
      />,
    );
  };

  const volume = draggingVolume ?? settings.soundEffectsVolume;
  const commitVolume = () => {
    if (draggingVolume !== null) updateSettings({ soundEffectsVolume: draggingVolume });
    setDraggingVolume(null);
  };

  const highResolution = appState.maxDisplayHeight >= 1440 ? '1440p' : '1080p';
  const hasHdrDisplay = appState.displays.some((d) => d.isHdr);
  const codecs = appState.codecs.filter(
    (c) => c.isHardwareEncoder === (settings.encoder === 'gpu'),
  );

  return (
    <div
      ref={containerRef}
      onScroll={(e) => (scrollTopRef.current = e.currentTarget.scrollTop)}
      className="h-full overflow-y-scroll bg-base-200 px-8 py-7"
    >
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Settings</h1>
        <PendingRecordingSettingsBanner />

        <Group title="Replays">
          <ToggleRow
            title="Keep replays ready"
            help="Always holds the last moments of your screen in memory. Nothing is saved until you press your hotkey."
            checked={settings.alwaysOnReplayBuffer}
            onChange={(on) => updateSettings({ alwaysOnReplayBuffer: on })}
          />
          <Row
            id="hotkey"
            title="Save hotkey"
            help="Press this after something good happens. Click the button, then press the keys you want."
          >
            <HotkeysSection
              settings={settings}
              updateSettings={updateSettings}
              only={HotkeyAction.SaveReplayBuffer}
            />
          </Row>
          <Row
            title="Replay length"
            help={`How far back a saved replay goes. This length uses up to about ${ramText} of memory.${
              neededMb > MAX_BUFFER_MB
                ? ' At this quality, replays may come out a little shorter.'
                : ''
            }`}
          >
            <Select
              items={lengths.map((s) => ({ value: String(s), label: formatBufferLength(s) }))}
              value={String(settings.replayBufferDuration)}
              onChange={(v) => updateSettings({ replayBufferDuration: Number(v) })}
            />
          </Row>
          {appState.displays.length > 1 && (
            <Row title="Screen to record" help="Pick the screen you play on.">
              <Select
                wide
                items={[
                  { value: 'auto', label: 'Main screen' },
                  ...appState.displays.map((d, i) => ({
                    value: d.deviceId,
                    label: `${d.deviceName || `Screen ${i + 1}`} (${d.width} x ${d.height})`,
                  })),
                ]}
                value={settings.selectedDisplay?.deviceId ?? 'auto'}
                onChange={(id) =>
                  updateSettings({
                    selectedDisplay: appState.displays.find((d) => d.deviceId === id) ?? null,
                  })
                }
              />
            </Row>
          )}
        </Group>

        <Group title="Video and sound">
          <Row
            stacked
            title="Quality"
            help="Higher looks better but makes bigger files. If your game stutters while this runs, go one step lower."
          >
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['low', 'Low', '720p, 30 fps'],
                  ['standard', 'Standard', '1080p, 60 fps'],
                  ['high', 'High', `${highResolution}, 60 fps`],
                ] as [VideoQualityPreset, string, string][]
              ).map(([preset, label, detail]) => {
                const isActive = settings.videoQualityPreset === preset;
                return (
                  <button
                    key={preset}
                    aria-pressed={isActive}
                    onClick={() => sendMessageToBackend('ApplyVideoPreset', { preset })}
                    className={`rounded-lg border px-4 py-3 text-left cursor-pointer transition-colors ${
                      isActive
                        ? 'border-primary bg-primary/10'
                        : 'border-base-400 bg-base-100 hover:border-gray-500'
                    }`}
                  >
                    <div className="text-sm font-medium">{label}</div>
                    <div className="mt-0.5 text-xs text-gray-400">{detail}</div>
                  </button>
                );
              })}
            </div>
            {settings.videoQualityPreset === 'custom' && (
              <p className="mt-3 text-[13px] text-gray-400">
                You are using your own quality settings from Advanced: {settings.resolution},{' '}
                {settings.frameRate} fps.
              </p>
            )}
          </Row>
          <Row title="Microphone" help="Adds your voice to replays. Choose Off to leave it out.">
            <Select wide items={micItems} value={mic?.id ?? 'off'} onChange={setMic} />
          </Row>
          <Row title="Sound effects" help="The sounds this app makes, like when you save a replay.">
            <div className="flex w-44 items-center gap-2.5">
              {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <RangeSlider
                aria-label="Sound effects volume"
                className="min-w-0 flex-1"
                min="0"
                max="1"
                step="0.02"
                value={volume}
                onChange={(e) => setDraggingVolume(parseFloat(e.target.value))}
                onMouseUp={commitVolume}
                onKeyUp={commitVolume}
              />
            </div>
          </Row>
        </Group>

        <Group title="Saving">
          <Row
            stacked
            title="Save folder"
            help="Each game gets its own folder in here. If a folder for that game already exists, it is used."
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 truncate rounded-lg border border-base-400 bg-base-200 px-3 py-2 text-sm text-gray-300">
                {settings.contentFolder || 'Not set'}
              </div>
              <button
                className="btn h-9 min-h-9 bg-base-100 border-base-400"
                onClick={() => sendMessageToBackend('SetVideoLocation')}
              >
                Change
              </button>
            </div>
          </Row>
          <Row
            title="Delete old replays"
            help="Removes your oldest replays once the save folder reaches this size. Other videos in the folder count toward the size, but only this app's replays are deleted."
          >
            <Select
              items={[
                { value: 'never', label: 'Never' },
                ...limits.map((gb) => ({
                  value: String(gb),
                  label: gb >= 1000 ? `Over ${gb / 1000} TB` : `Over ${gb} GB`,
                })),
              ]}
              value={settings.unlimitedStorage ? 'never' : String(settings.storageLimit)}
              onChange={setStorageLimit}
            />
          </Row>
        </Group>

        <Group title="App">
          <ToggleRow
            title="Start with Windows"
            help="Opens by itself when you turn on your PC, so replays are always ready."
            checked={settings.runOnStartup}
            onChange={(on) => updateSettings({ runOnStartup: on })}
          />
          {settings.runOnStartup && (
            <ToggleRow
              title="Start minimized"
              help="Starts in the tray by the clock without opening the window."
              checked={settings.startupWindowMode === 'Minimized'}
              onChange={(on) =>
                updateSettings({
                  startupWindowMode: (on ? 'Minimized' : 'Normal') as StartupWindowMode,
                })
              }
            />
          )}
          <ToggleRow
            title="Keep running when I close the window"
            help="The app stays in the tray by the clock and can still save replays. Turn this off to quit it completely instead."
            checked={settings.closeButtonAction === 'Minimize'}
            onChange={(on) =>
              updateSettings({ closeButtonAction: (on ? 'Minimize' : 'Exit') as CloseButtonAction })
            }
          />
          {!fromStore && (
            <ToggleRow
              title="Install updates automatically"
              help="Installs new versions while you're not playing. When this is off, the app tells you about a new version and you choose when to install it."
              checked={settings.autoInstallUpdates}
              onChange={(on) => updateSettings({ autoInstallUpdates: on })}
            />
          )}
          <UpdateRow />
        </Group>

        <button
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((open) => !open)}
          className="mb-4 flex w-full items-center justify-between rounded-xl border border-base-400 bg-base-300 px-5 py-4 text-left cursor-pointer hover:border-gray-500 transition-colors"
        >
          <span>
            <span className="block text-[15px] font-medium">Advanced</span>
            <span className="mt-1 block text-[13px] text-gray-400">
              Most people never need these. Open this if something looks or sounds wrong.
            </span>
          </span>
          <ChevronDown
            size={20}
            className={`text-gray-400 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
          />
        </button>

        {showAdvanced && (
          <div className="pt-4">
            <Group title="Game performance">
              <ToggleRow
                title="Go easy on my game"
                help="Uses the fastest way to make the video, so your game keeps more of your graphics card. Turn it off for slightly cleaner video in fast action."
                checked={settings.lightRecording}
                onChange={(on) => updateSettings({ lightRecording: on })}
              />
              <ToggleRow
                title="Newer screen recording"
                help="Keeps your screens from going black for a second when Netflix or Spotify starts. On Windows 10 it shows a yellow border around your screen. If your clips come out black, turn it off or set your game to borderless windowed."
                checked={settings.modernScreenCapture}
                onChange={(on) => updateSettings({ modernScreenCapture: on })}
              />
              {/* Only applies while a game is recorded directly */}
              {settings.autoRecordGames && appState.gpuVendor !== GpuVendor.Intel && (
                <ToggleRow
                  title="Put smooth replays first"
                  help="Keeps replays from stuttering in demanding games. Turn it off to give the game a few more frames instead."
                  checked={settings.gpuPriority === 'Realtime'}
                  onChange={(on) => updateSettings({ gpuPriority: on ? 'Realtime' : 'High' })}
                />
              )}
            </Group>

            <Group title="Fixing problems">
              <ToggleRow
                title="Record the game directly"
                help="Records only the game instead of your whole screen, and starts when a game opens. Try this if replays come out black or show the wrong thing."
                checked={settings.autoRecordGames}
                onChange={(on) =>
                  updateSettings({
                    autoRecordGames: on,
                    ...(on ? { recordingMode: 'Buffer' as const } : {}),
                  })
                }
              />
              <ToggleRow
                title="Start fresh after each save"
                help="Two saves in a row never show the same moment twice. Turn this off if you want every replay to be the full length."
                checked={settings.clearReplayBufferAfterSave}
                onChange={(on) => updateSettings({ clearReplayBufferAfterSave: on })}
              />
              <ToggleRow
                title="Fill the screen for stretched games"
                help="For people who play in 4:3. Fills the video instead of leaving black bars on the sides."
                checked={settings.stretch4By3}
                onChange={(on) => updateSettings({ stretch4By3: on })}
              />
              {hasHdrDisplay && (
                <ToggleRow
                  title="Record in HDR"
                  help="Keeps HDR color. Turn this off if your replays look washed out when you share them."
                  checked={settings.enableHdr}
                  onChange={(on) => updateSettings({ enableHdr: on })}
                />
              )}
            </Group>

            <Group title="File names">
              <ReplayNameSetting
                template={settings.replayNameTemplate}
                onChange={(replayNameTemplate) => updateSettings({ replayNameTemplate })}
              />
            </Group>

            <Group title="Sound">
              <Row
                title="PC sound"
                help="Which speakers or headset to record. Leave this on Windows default unless replays are silent."
              >
                <Select
                  wide
                  items={[
                    { value: 'off', label: 'Off' },
                    { value: 'default', label: 'Windows default' },
                    ...appState.outputDevices.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                  value={speaker?.id ?? 'off'}
                  onChange={setSpeaker}
                />
              </Row>
              {mic && (
                <ToggleRow
                  title="Reduce microphone noise"
                  help="Cuts out fans and keyboard sounds. Turn it off if your voice sounds muffled."
                  checked={!!mic.noiseSuppression}
                  onChange={(on) =>
                    updateSettings({
                      inputDevices: settings.inputDevices.map((d) => ({
                        ...d,
                        noiseSuppression: on || undefined,
                      })),
                    })
                  }
                />
              )}
            </Group>

            <Group title="Your own video quality">
              <ToggleRow
                title="Use my own settings"
                help="Replaces Low, Standard and High with the values below."
                checked={settings.videoQualityPreset === 'custom'}
                onChange={(on) =>
                  sendMessageToBackend('ApplyVideoPreset', { preset: on ? 'custom' : 'standard' })
                }
              />
              {settings.videoQualityPreset === 'custom' && (
                <>
                  <Row title="Resolution" help="The size of the video.">
                    <Select
                      items={(
                        [
                          ['720p', 0],
                          ['1080p', 0],
                          ['1440p', 1440],
                          ['4K', 2160],
                        ] as const
                      )
                        .filter(([, min]) => appState.maxDisplayHeight >= min)
                        .map(([v]) => ({ value: v, label: v }))}
                      value={settings.resolution}
                      onChange={(v) =>
                        updateSettings({ resolution: v as typeof settings.resolution })
                      }
                    />
                  </Row>
                  <Row title="Frame rate" help="Higher is smoother and makes bigger files.">
                    <Select
                      items={[30, 60, 120, 144].map((v) => ({
                        value: String(v),
                        label: `${v} fps`,
                      }))}
                      value={String(settings.frameRate)}
                      onChange={(v) => updateSettings({ frameRate: Number(v) })}
                    />
                  </Row>
                  <Row
                    title="Bitrate"
                    help="How much detail is kept each second. 30 is good for 1080p, 50 for 1440p."
                  >
                    <div className="w-44">
                      <BitrateInput
                        value={
                          settings.rateControl === 'VBR' ? settings.maxBitrate : settings.bitrate
                        }
                        onChange={(rate) =>
                          updateSettings({
                            rateControl: 'VBR',
                            bitrate: rate,
                            maxBitrate: rate,
                            minBitrate: Math.max(1, Math.round(rate / 2)),
                          })
                        }
                      />
                    </div>
                  </Row>
                  <Row
                    title="Made by"
                    help="The graphics card is much easier on your game. Use the processor only if the graphics card option doesn't work."
                  >
                    <Select
                      items={[
                        { value: 'gpu', label: 'Graphics card' },
                        { value: 'cpu', label: 'Processor' },
                      ]}
                      value={settings.encoder}
                      onChange={(v) => updateSettings({ encoder: v as 'gpu' | 'cpu' })}
                    />
                  </Row>
                  {codecs.length > 0 && (
                    <Row
                      title="Video format"
                      help="H.264 plays everywhere. HEVC and AV1 make smaller files, but some apps can't open them."
                    >
                      <Select
                        wide
                        items={codecs.map((c) => ({
                          value: c.internalEncoderId,
                          label: c.friendlyName,
                        }))}
                        value={settings.codec?.internalEncoderId}
                        onChange={(id) =>
                          updateSettings({
                            codec: codecs.find((c) => c.internalEncoderId === id) ?? null,
                          })
                        }
                      />
                    </Row>
                  )}
                </>
              )}
            </Group>
            {isHevcEncoder(settings.codec?.internalEncoderId) && (
              <HevcExtensionWarning className="mb-8" />
            )}

            <Group title="More">
              <ToggleRow
                title="Ask before deleting"
                help="Shows a question first, so a video isn't deleted by accident."
                checked={settings.confirmBeforeDeleting}
                onChange={(on) => updateSettings({ confirmBeforeDeleting: on })}
              />
              <Row
                title="Log file"
                help="A record of what the app did. Useful to send along when something breaks."
              >
                <button
                  className="btn h-9 min-h-9 bg-base-100 border-base-400"
                  onClick={() => sendMessageToBackend('OpenLogsLocation')}
                >
                  Show file
                </button>
              </Row>
            </Group>
          </div>
        )}

        <p className="pb-4 text-xs leading-relaxed text-gray-500">
          UnShadow Play is a modified version of Segra, which is open source under GPLv2.{' '}
          <button
            className="underline cursor-pointer hover:text-gray-300"
            onClick={() =>
              sendMessageToBackend('OpenInBrowser', { Url: 'https://github.com/Segergren/Segra' })
            }
          >
            See the original
          </button>
        </p>
      </div>
    </div>
  );
}
