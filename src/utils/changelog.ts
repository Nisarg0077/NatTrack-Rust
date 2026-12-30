import rawChangelog from '../../CHANGELOG.md?raw';

export interface ChangelogItem {
  label?: string;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  tag: string;
  title: string;
  date?: string;
  items: ChangelogItem[];
}

function stripInlineMarkdown(text: string): string {
  return text.replace(/`([^`]+)`/g, '$1').trim();
}

export function parseChangelog(markdown: string): ChangelogEntry[] {
  const lines = markdown.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];
  let current: ChangelogEntry | null = null;

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+v?(\d+\.\d+\.\d+)(?:\s+[—–-]\s*(.+))?\s*$/i);
    if (headingMatch) {
      if (current) entries.push(current);
      const version = headingMatch[1];
      current = {
        version,
        tag: `v${version}`,
        title: (headingMatch[2] || `Release v${version}`).trim(),
        items: [],
      };
      continue;
    }

    if (!current) continue;

    const dateMatch = line.match(/^_Released:\s*(.+?)_\s*$/i);
    if (dateMatch) {
      current.date = dateMatch[1].trim();
      continue;
    }

    const bulletMatch = line.match(/^-\s+\*\*(.+?):\*\*\s*(.+)$/);
    if (bulletMatch) {
      current.items.push({
        label: stripInlineMarkdown(bulletMatch[1]),
        text: stripInlineMarkdown(bulletMatch[2]),
      });
      continue;
    }

    const plainBullet = line.match(/^-\s+(.+)$/);
    if (plainBullet) {
      current.items.push({
        text: stripInlineMarkdown(plainBullet[1]),
      });
    }
  }

  if (current) entries.push(current);
  return entries;
}

export const APP_CHANGELOG: ChangelogEntry[] = parseChangelog(rawChangelog);
