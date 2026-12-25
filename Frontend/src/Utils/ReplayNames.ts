// Mirrors ReplayNaming.FormatName in the backend, which names the real files

export const DEFAULT_REPLAY_NAME = '{game} {date} {time}';

export const REPLAY_NAME_STYLES = [
  { value: DEFAULT_REPLAY_NAME, label: 'Game, then date' },
  { value: '{date} {time} {game}', label: 'Date, then game' },
  { value: '{date} {time}', label: 'Date only' },
  { value: '{game} - {longdate} {time12}', label: 'Easy to read' },
];

export const REPLAY_NAME_PARTS = [
  { token: '{game}', label: 'Game' },
  { token: '{date}', label: 'Date' },
  { token: '{time}', label: 'Time' },
  { token: '{longdate}', label: 'Date in words' },
  { token: '{time12}', label: 'AM/PM time' },
];

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const two = (n: number) => String(n).padStart(2, '0');

export function previewReplayName(template: string, game: string, time: Date): string {
  const hours = time.getHours();
  const values: Record<string, string> = {
    date: `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`,
    time: `${two(hours)}-${two(time.getMinutes())}-${two(time.getSeconds())}`,
    longdate: `${MONTHS[time.getMonth()]} ${time.getDate()} ${time.getFullYear()}`,
    time12: `${hours % 12 || 12}-${two(time.getMinutes())} ${hours < 12 ? 'AM' : 'PM'}`,
    game,
  };
  const clean = (template.trim() || DEFAULT_REPLAY_NAME)
    .replace(
      /\{(date|time|longdate|time12|game)\}/gi,
      (_, key: string) => values[key.toLowerCase()],
    )
    .replace(/[\\/:*?"<>|%]/g, '_')
    .split(' ')
    .filter(Boolean)
    .join(' ')
    .slice(0, 150)
    .replace(/^[. ]+|[. ]+$/g, '');
  return `${clean || previewReplayName(DEFAULT_REPLAY_NAME, game, time).slice(0, -4)}.mp4`;
}
