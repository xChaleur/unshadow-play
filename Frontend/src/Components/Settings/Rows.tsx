import { ReactNode } from 'react';

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2.5 text-sm font-medium text-gray-400">{title}</h2>
      <div className="rounded-xl border border-base-400 bg-base-300 divide-y divide-base-400">
        {children}
      </div>
    </section>
  );
}

interface RowProps {
  id?: string;
  title: string;
  help: ReactNode;
  children: ReactNode;
  // Puts the control under the text, for wide controls
  stacked?: boolean;
}

export function Row({ id, title, help, children, stacked = false }: RowProps) {
  return (
    <div
      id={id}
      className={`px-5 py-4 ${stacked ? '' : 'flex items-center justify-between gap-8'}`}
    >
      <div className="min-w-0">
        <div className="text-[15px] font-medium">{title}</div>
        <div className="mt-1 max-w-xl text-[13px] leading-relaxed text-gray-400">{help}</div>
      </div>
      <div className={stacked ? 'mt-3' : 'shrink-0'}>{children}</div>
    </div>
  );
}

interface ToggleRowProps {
  title: string;
  help: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleRow({ title, help, checked, onChange }: ToggleRowProps) {
  return (
    <label className="block cursor-pointer">
      <Row title={title} help={help}>
        <input
          type="checkbox"
          role="switch"
          aria-label={title}
          className="toggle toggle-primary"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
      </Row>
    </label>
  );
}
