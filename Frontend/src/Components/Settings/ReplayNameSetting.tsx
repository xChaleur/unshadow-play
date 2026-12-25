import { useEffect, useRef, useState } from 'react';
import DropdownSelect from '../DropdownSelect';
import { Row } from './Rows';
import {
  DEFAULT_REPLAY_NAME,
  previewReplayName,
  REPLAY_NAME_PARTS,
  REPLAY_NAME_STYLES,
} from '../../Utils/ReplayNames';

const CUSTOM = 'custom';
const SAMPLE_TIME = new Date();

interface ReplayNameSettingProps {
  template: string;
  onChange: (template: string) => void;
}

export default function ReplayNameSetting({ template, onChange }: ReplayNameSettingProps) {
  const isPreset = REPLAY_NAME_STYLES.some((style) => style.value === template);
  const [isCustom, setIsCustom] = useState(!isPreset);
  const [draft, setDraft] = useState(template);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(template);
    if (!REPLAY_NAME_STYLES.some((style) => style.value === template)) setIsCustom(true);
  }, [template]);

  const save = (value: string) => {
    const next = value.trim() || DEFAULT_REPLAY_NAME;
    setDraft(next);
    if (next !== template) onChange(next);
  };

  // Adds the part where the cursor is
  const insert = (token: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const before = draft.slice(0, start);
    const space = before && !before.endsWith(' ') ? ' ' : '';
    const next = before + space + token + draft.slice(end);
    save(next);
    const cursor = start + space.length + token.length;
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <Row
      stacked
      title="Replay names"
      help="How new replays are named. The ones you already have keep their names."
    >
      <div className="flex items-center gap-3">
        <div className="w-52 shrink-0">
          <DropdownSelect
            items={[
              ...REPLAY_NAME_STYLES.map(({ value, label }) => ({ value, label })),
              { value: CUSTOM, label: 'Make my own' },
            ]}
            value={isCustom ? CUSTOM : template}
            onChange={(value) => {
              setIsCustom(value === CUSTOM);
              if (value !== CUSTOM) save(value);
            }}
            buttonClassName="btn h-9 min-h-9 w-full justify-between bg-base-100 border-base-400"
          />
        </div>
        <div className="min-w-0 flex-1 truncate text-sm text-gray-300" data-testid="name-preview">
          {previewReplayName(isCustom ? draft : template, 'Overwatch', SAMPLE_TIME)}
        </div>
      </div>

      {isCustom && (
        <div className="mt-3">
          <input
            ref={inputRef}
            aria-label="Your own replay name"
            className="input h-10 w-full border-base-400 bg-base-200"
            maxLength={120}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => save(draft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-gray-400">Add:</span>
            {REPLAY_NAME_PARTS.map(({ token, label }) => (
              <button
                key={token}
                className="btn btn-sm bg-base-100 border-base-400 font-medium"
                // Keeps the cursor where it was in the text
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(token)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-gray-400">
            Type any words you like around the parts. If two replays would get the same name, the
            second one gets a (2).
          </p>
        </div>
      )}
    </Row>
  );
}
