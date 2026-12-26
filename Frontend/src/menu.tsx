import { useSettings } from './Context/SettingsContext';
import { useAppState } from './Context/AppStateContext';
import RecordingCard from './Components/RecordingCard';
import { useImports } from './Context/ImportContext';
import { useContentMigration } from './Context/ContentMigrationContext';
import { useClipping } from './Context/ClippingContext';
import { useObsDownload } from './Context/ObsDownloadContext';
import ImportCard from './Components/ImportCard';
import ContentMigrationCard from './Components/ContentMigrationCard';
import ClippingCard from './Components/ClippingCard';
import UnavailableDeviceCard from './Components/UnavailableDeviceCard';
import StatusCardStack, { StatusCard } from './Components/StatusCardStack';
import PromoCard from './Components/PromoCard';
import ReplayStatus from './Components/ReplayStatus';
import UpdateReady from './Components/UpdateReady';
import Logo from './Components/Logo';
import { Clapperboard, History, LucideIcon, Settings } from 'lucide-react';

interface MenuProps {
  selectedMenu: string;
  onSelectMenu: (menu: string) => void;
}

const MENU: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: 'Replay Buffer', label: 'Replays', Icon: History },
  { id: 'Clips', label: 'Clips', Icon: Clapperboard },
  { id: 'Settings', label: 'Settings', Icon: Settings },
];

export default function Menu({ selectedMenu, onSelectMenu }: MenuProps) {
  const settings = useSettings();
  const appState = useAppState();
  const { hasLoadedObs, recording, preRecording } = appState;
  const { obsDownloadProgress } = useObsDownload();
  const { migrations: contentMigrations } = useContentMigration();
  const { imports } = useImports();
  const { clippingProgress } = useClipping();

  const hasUnavailableDevices = () => {
    const unavailableInput = settings.inputDevices.some(
      (deviceSetting: { id: string }) =>
        deviceSetting.id !== 'default' &&
        !appState.inputDevices.some((d) => d.id === deviceSetting.id),
    );
    const unavailableOutput = settings.outputDevices.some(
      (deviceSetting: { id: string }) =>
        deviceSetting.id !== 'default' &&
        !appState.outputDevices.some((d) => d.id === deviceSetting.id),
    );
    return unavailableInput || unavailableOutput;
  };

  const statusCards: StatusCard[] = [
    ...Object.values(imports).map((importItem) => ({
      key: `import:${importItem.id}`,
      node: <ImportCard importItem={importItem} />,
    })),
    ...Object.values(contentMigrations).map((migration) => ({
      key: `migration:${migration.id}`,
      node: <ContentMigrationCard migration={migration} />,
    })),
    ...(hasUnavailableDevices()
      ? [{ key: 'unavailable-devices', node: <UnavailableDeviceCard /> }]
      : []),
    ...(preRecording || (recording && recording.endTime == null)
      ? [
          {
            key: 'recording',
            node: <RecordingCard recording={recording} preRecording={preRecording} />,
            pinned: true,
          },
        ]
      : []),
    ...Object.values(clippingProgress).map((clipping) => ({
      key: `clip:${clipping.id}`,
      node: <ClippingCard clipping={clipping} />,
    })),
  ];

  return (
    <div className="bg-base-300 w-60 h-screen flex flex-col border-r border-base-400">
      <div className="flex items-center gap-2.5 px-5 pt-6 pb-5">
        <Logo />
        <span className="text-[15px] font-semibold tracking-tight">UnShadow Play</span>
      </div>

      <nav className="flex flex-col gap-1 px-3">
        {MENU.map(({ id, label, Icon }) => {
          const isActive = selectedMenu === id;
          return (
            <button
              key={id}
              onMouseDown={() => onSelectMenu(id)}
              className={`flex items-center gap-3 h-10 px-3 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                isActive
                  ? 'bg-base-100 text-white'
                  : 'text-gray-400 hover:text-gray-100 hover:bg-white/5'
              }`}
            >
              <Icon size={18} className={isActive ? 'text-primary' : ''} />
              {label}
            </button>
          );
        })}
      </nav>

      <StatusCardStack cards={statusCards} />

      {/* OBS Loading Section */}
      {!hasLoadedObs && obsDownloadProgress !== null && obsDownloadProgress < 100 && (
        <div className="mb-4 flex flex-col items-center px-4">
          <p className="text-center text-sm text-gray-300 mb-2">Downloading the recorder</p>
          <div className="w-full bg-base-200 rounded-full h-1.5">
            <div
              className="h-1.5 rounded-full bg-primary transition-all duration-300"
              style={{ width: `${obsDownloadProgress}%` }}
            ></div>
          </div>
          <p className="text-gray-500 text-xs mt-1">{obsDownloadProgress}%</p>
        </div>
      )}

      <PromoCard />
      <UpdateReady />

      <div className="border-t border-base-400 px-5 py-5">
        <ReplayStatus onOpenSettings={() => onSelectMenu('Settings')} />
      </div>
    </div>
  );
}
