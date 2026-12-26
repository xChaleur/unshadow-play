import { Coffee } from 'lucide-react';
import { sendMessageToBackend } from '../Utils/MessageUtils';

const KOFI_URL = 'https://ko-fi.com/xchaleur';

export default function SupportButton() {
  return (
    <button
      className="btn btn-sm h-8 bg-base-300 border-base-400 font-medium hover:text-primary"
      onClick={() => sendMessageToBackend('OpenInBrowser', { Url: KOFI_URL })}
    >
      <Coffee size={16} />
      Donate on Ko-fi
    </button>
  );
}
