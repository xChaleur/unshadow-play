import { Download, RotateCw } from 'lucide-react';
import { useUpdate } from '../Context/UpdateContext';

// Shows in the menu when there is a new version
export default function UpdateReady() {
  const { updateInfo, downloadUpdate, installUpdate } = useUpdate();
  if (!updateInfo || updateInfo.status === 'error') return null;

  const { status, version, progress } = updateInfo;
  return (
    <div className="border-t border-base-400 px-5 py-4">
      <div className="text-sm font-medium">
        {status === 'ready' ? 'Update ready' : 'Update available'}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-gray-400">
        {status === 'ready'
          ? `Version ${version} installs when the app restarts.`
          : `You have ${__APP_VERSION__}. The new version is ${version}.`}
      </p>
      {status === 'ready' ? (
        <button className="btn btn-primary btn-sm h-9 w-full mt-3" onClick={installUpdate}>
          <RotateCw size={15} />
          Restart and update
        </button>
      ) : (
        <button
          className="btn btn-primary btn-sm h-9 w-full mt-3"
          disabled={status !== 'available'}
          onClick={downloadUpdate}
        >
          <Download size={15} />
          {status === 'available' ? 'Download update' : `Downloading ${progress}%`}
        </button>
      )}
    </div>
  );
}
