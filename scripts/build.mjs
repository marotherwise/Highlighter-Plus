// Builds store-ready zips from src/:
//   dist/highlighter-plus-<version>-chrome.zip   Chrome Web Store and Microsoft Edge Add-ons
//   dist/highlighter-plus-<version>-firefox.zip  Firefox Add-ons (addons.mozilla.org)
//
// Usage: node scripts/build.mjs
// Needs Node 22 or newer and nothing else.

import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

// Firefox add-on ID. Never change it after the first upload to addons.mozilla.org.
const FIREFOX_ID = 'highlighter-plus@marotherwise';

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

// Every file under src, as paths relative to src with forward slashes; skips dotfiles
function listFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    if (name.startsWith('.')) return [];
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [relative(src, full).replaceAll('\\', '/')];
  }).sort();
}

// ---- Checks, so a broken package is never built ----

const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
const files = listFiles(src);

for (const file of files.filter(f => f.endsWith('.js'))) {
  try {
    execFileSync(process.execPath, ['--check', join(src, file)], { stdio: 'pipe' });
  } catch (error) {
    fail(`${file} has a syntax error:\n${error.stderr}`);
  }
}

const english = JSON.parse(readFileSync(join(src, '_locales/en/messages.json'), 'utf8'));
for (const locale of readdirSync(join(src, '_locales'))) {
  const messages = JSON.parse(readFileSync(join(src, '_locales', locale, 'messages.json'), 'utf8'));
  const missing = Object.keys(english).filter(key => !(key in messages));
  if (missing.length) fail(`_locales/${locale} is missing: ${missing.join(', ')}`);
  const summary = messages.extDescription.message;
  if (summary.length > 132) fail(`_locales/${locale} extDescription is ${summary.length} characters; the stores allow 132`);
}

// Files the manifest points to must exist
const referenced = [
  ...Object.values(manifest.icons),
  manifest.action.default_popup,
  manifest.background.service_worker,
  ...manifest.content_scripts.flatMap(c => c.js)
];
for (const file of referenced) {
  if (!files.includes(file)) fail(`manifest.json points to ${file}, which doesn't exist`);
}

// ---- Firefox manifest ----

function firefoxManifest(m) {
  const copy = structuredClone(m);
  delete copy.minimum_chrome_version;
  // Firefox runs the background as an event page, not a service worker
  copy.background = { scripts: ['shared/url.js', m.background.service_worker] };
  copy.browser_specific_settings = {
    gecko: {
      id: FIREFOX_ID,
      strict_min_version: '128.0',
      // Nothing is collected unless the user sends the feedback form, and Firefox asks first
      data_collection_permissions: {
        required: ['none'],
        optional: ['personalCommunications', 'personallyIdentifyingInfo']
      }
    }
  };
  return copy;
}

// ---- A small zip writer (deflate, no external tools) ----

function dosDateTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function zip(entries) {
  const { time, day } = dosDateTime(new Date());
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const useDeflate = packed.length < data.length;
    const body = useDeflate ? packed : data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // file names are UTF-8
    local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(useDeflate ? 8 : 0, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);

    offset += local.length + nameBytes.length + body.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

// ---- Build ----

function build(target, manifestForTarget) {
  const entries = files.map(name => ({
    name,
    data: name === 'manifest.json'
      ? Buffer.from(JSON.stringify(manifestForTarget, null, 2) + '\n')
      : readFileSync(join(src, name))
  }));
  const out = join(dist, `highlighter-plus-${manifest.version}-${target}.zip`);
  writeFileSync(out, zip(entries));
  const kb = (statSync(out).size / 1024).toFixed(0);
  console.log(`✓ ${relative(root, out)}  (${entries.length} files, ${kb} KB)`);
}

mkdirSync(dist, { recursive: true });
build('chrome', manifest);
build('firefox', firefoxManifest(manifest));
console.log(`\nChrome zip: upload to the Chrome Web Store and to Microsoft Edge Add-ons.\nFirefox zip: upload to addons.mozilla.org.`);
