import { useUpdate } from '../../Context/UpdateContext';
import { useSettings } from '../../Context/SettingsContext';
import { Row } from './Rows';

const IS_TEST_COPY = __APP_VERSION__ === 'Developer Preview';

export default function UpdateRow() {
  const {
    updateInfo,
    checkResult,
    newestVersion,
    fromStore,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
  } = useUpdate();
  const { autoInstallUpdates } = useSettings();
  const status = updateInfo?.status;
  const isDownloading = status === 'downloading' || status === 'downloaded';

  if (fromStore)
    return (
      <Row
        title={`Version ${__APP_VERSION__}`}
        help="The Microsoft Store keeps this app up to date."
      >
        {null}
      </Row>
    );

  const help = () => {
    if (status === 'ready')
      return autoInstallUpdates
        ? `Version ${updateInfo?.version} is ready. It installs by itself once this window is closed and you're not playing, or right now if you restart.`
        : `Version ${updateInfo?.version} is ready. It installs the next time the app starts, or right now if you restart.`;
    if (isDownloading) return `Downloading version ${updateInfo?.version}...`;
    if (checkResult === 'checking') return 'Checking...';
    if (checkResult === 'failed' || status === 'error')
      return "That didn't work. Check your internet connection and try again.";
    if (status === 'available') return `Version ${updateInfo?.version} is available.`;
    if (checkResult === 'current') return 'You have the newest version.';
    if (checkResult === 'unavailable')
      return newestVersion
        ? `The newest version on GitHub is ${newestVersion}. This test copy can't install it by itself.`
        : "Couldn't find a published version on GitHub. This test copy can't update itself.";
    return 'The app looks for new versions when it starts and every 4 hours.';
  };

  const [label, onClick] =
    status === 'ready'
      ? ['Restart and update', installUpdate]
      : status === 'available'
        ? ['Download update', downloadUpdate]
        : ['Check for updates', checkForUpdates];

  return (
    <Row
      title={IS_TEST_COPY ? 'Version: test copy' : `Version ${__APP_VERSION__}`}
      help={<span role="status">{help()}</span>}
    >
      <button
        className={`btn h-9 min-h-9 ${label === 'Check for updates' ? 'bg-base-100 border-base-400' : 'btn-primary'}`}
        disabled={checkResult === 'checking' || isDownloading}
        onClick={onClick}
      >
        {label}
      </button>
    </Row>
  );
}
