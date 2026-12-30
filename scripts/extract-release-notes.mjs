#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

/**
 * Extracts release title and markdown notes for a given tag/version from CHANGELOG.md.
 * Usage:
 *   node scripts/extract-release-notes.mjs v2.1.0 [outputFile]
 *
 * When GITHUB_OUTPUT is set, appends:
 *   title=...
 *   has_notes=true|false
 */
const rawTag = process.argv[2] || '';
const outPath = process.argv[3] || 'release-notes.md';
const changelogPath = path.resolve(process.cwd(), 'CHANGELOG.md');

function escapeOutput(value) {
  return String(value).replace(/\r?\n/g, ' ').trim();
}

function writeOutputs(title, hasNotes) {
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `title=${escapeOutput(title)}\nhas_notes=${hasNotes ? 'true' : 'false'}\n`,
      'utf8'
    );
  }
}

const normalizedVersion = rawTag.replace(/^v/i, '').trim();
const tag = normalizedVersion ? `v${normalizedVersion}` : rawTag.trim();
const fallbackTitle = tag ? `NetTrack Rust ${tag}` : 'NetTrack Rust Release';

if (!normalizedVersion || !fs.existsSync(changelogPath)) {
  writeOutputs(fallbackTitle, false);
  process.exit(0);
}

const content = fs.readFileSync(changelogPath, 'utf8');
const lines = content.split(/\r?\n/);

const escapedVer = normalizedVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headingRegex = new RegExp(`^##\\s+v?${escapedVer}(?:\\s+[—–-]\\s*(.+))?\\s*$`, 'i');

let startIdx = -1;
let subtitle = '';
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(headingRegex);
  if (m) {
    startIdx = i + 1;
    subtitle = (m[1] || '').trim();
    break;
  }
}

if (startIdx === -1) {
  writeOutputs(fallbackTitle, false);
  process.exit(0);
}

let endIdx = lines.length;
for (let i = startIdx; i < lines.length; i++) {
  if (/^##\s+/.test(lines[i])) {
    endIdx = i;
    break;
  }
}

const body = lines.slice(startIdx, endIdx).join('\n').trim();
const title = subtitle ? `NetTrack Rust ${tag} — ${subtitle}` : fallbackTitle;

if (!body) {
  writeOutputs(title, false);
  process.exit(0);
}

fs.writeFileSync(outPath, `${body}\n`, 'utf8');
writeOutputs(title, true);

if (!process.env.GITHUB_OUTPUT) {
  console.log(JSON.stringify({ tag, title, has_notes: true, outPath }, null, 2));
}
