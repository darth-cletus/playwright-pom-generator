// Small pieces shared by the views of the test library page.
import type {ReactNode} from 'react';
import type {TestStatus} from '../core/library';
import type {Notice} from './store';

const statuses: Record<TestStatus, {icon: string; word: string}> = {
  ready: {icon: '\u2713', word: 'Ready'},
  draft: {icon: '\u2013', word: 'Draft'},
  needs_update: {icon: '\u2715', word: 'Needs update'},
};

export const statusOrder: TestStatus[] = ['draft', 'ready', 'needs_update'];

export function statusWord(status: TestStatus): string {
  return statuses[status].word;
}

/** Status always has an icon, a word and a color (UI.md). */
export function Status({status}: {status: TestStatus}) {
  const {icon, word} = statuses[status];
  return <span className={`status ${status}`}><span aria-hidden="true">{icon}</span>{word}</span>;
}

export function Missing({children = 'Missing'}: {children?: ReactNode}) {
  return <span className="error"><span aria-hidden="true">{'\u2715 '}</span>{children}</span>;
}

export function NoticeBox({notice, onClose}: {notice: Notice | null; onClose: () => void}) {
  return <div role="status" aria-live="polite">
    {notice && <div className={`notice ${notice.tone}`}>
      <div className="row" style={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
        <div className="grow">
          <strong className={notice.tone === 'success' ? 'success' : notice.tone}>{notice.text}</strong>
          {!!notice.items?.length && <ul>{notice.items.map((item, index) => <li key={index}>{item}</li>)}</ul>}
        </div>
        <button className="link" onClick={onClose}>Dismiss</button>
      </div>
    </div>}
  </div>;
}

/** "Today", "Yesterday", or a short date such as "22 Dec". */
export function changedText(savedAt: string | undefined, now = new Date()): string {
  if (!savedAt) return '\u2014';
  const date = new Date(savedAt);
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((day(now) - day(date)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const short = date.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});
  return date.getFullYear() === now.getFullYear() ? short : `${short} ${date.getFullYear()}`;
}

export function download(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Run an async handler from an event without leaving a floating promise. */
export function act<Args extends unknown[]>(work: (...args: Args) => Promise<unknown>) {
  return (...args: Args): void => {
    void work(...args).catch((cause: unknown) => globalThis.reportError(cause));
  };
}

export function Field({label, hint, id: given, children}: {label: string; hint?: ReactNode; id?: string; children: (id: string) => ReactNode}) {
  const id = given ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return <div className="grow">
    <label htmlFor={id}>{label}</label>
    {children(id)}
    {hint && <p className="muted" style={{margin: '4px 0 0'}}>{hint}</p>}
  </div>;
}

export function ExportsAs({children}: {children: ReactNode}) {
  return <p className="muted" style={{marginTop: 16}}>Exports as {children}</p>;
}
