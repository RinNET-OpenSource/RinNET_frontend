// Offline maintenance only. See src/features/chuni/trophies/README.md for the three inputs.
import { deepStrictEqual, ok } from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';

const [musicPath, segaPath, historyPath, option] = process.argv.slice(2);
if (!historyPath || (option && option !== '--write')) {
  throw new Error(
    'Usage: node scripts/chuni-trophies.mjs rinnet-music.json sega-music.json history-snapshots.json [--write]',
  );
}

const read = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const output = new URL('../src/features/chuni/trophies/', import.meta.url);
const current = 25500; // JP Mate PLUS. Its own songs have no completion trophy yet.
const snapshot = read(historyPath)[current];
const { songs } = JSON.parse(gunzipSync(Buffer.from(snapshot.gzip, 'base64')).toString('utf8'));
const reference = new Map(songs.map((song) => [song.id, song]));
const local = new Map(
  read(musicPath)
    .filter((s) => s.levels[3]?.enable)
    .map((s) => [s.musicId, s]),
);
const officialSongs = read(segaPath).sort((a, b) => a.id - b.id);
const active = officialSongs.filter((s) => !s.we_kanji && s.lev_mas);
deepStrictEqual(
  active.map((s) => Number(s.id)),
  [...reference.keys()].sort((a, b) => a - b),
  'The two JP sources cover different songs. Check their effective dates.',
);
ok(local.size > 0 && active.length > 0, 'Empty catalog');

// Keep the cover index separate from the trophy roster. Other CHUNI pages also show
// WORLD'S END and songs from the current release. Only accept static SEGA filenames.
const jackets = {};
for (const { id, image } of officialSongs) {
  ok(/^\d+$/.test(id) && /^[a-f0-9]{16}\.jpg$/i.test(image), `Invalid jacket for ${id}`);
  ok(!(Number(id) in jackets), `Duplicate jacket for ${id}`);
  jackets[Number(id)] = image;
}

const grouped = new Map();
const missing = [];
const changes = [];
const genres = {
  'POPS & ANIME': 'POPS_ANIME',
  niconico: 'NICONICO',
  東方Project: 'TOUHOU',
  イロドリミドリ: 'IRODORI',
  ゲキマイ: 'GEKICHUMA',
};

function releaseCode(version) {
  const major = Math.floor(version / 10000);
  return `v${major} ${(version / 10000).toFixed(2)}.00`;
}

for (const official of active) {
  const id = Number(official.id);
  const song = local.get(id);
  const ref = reference.get(id);
  // Prefer the release of the normal charts (e.g. 242 was previously WE-only as 8024).
  const release = song?.releaseVersion ?? releaseCode(ref.version);
  if (release === releaseCode(current)) continue;
  ok(/^v[12] [12]\.\d{2}\.00$/.test(release), `Invalid release for ${id}`);
  if (!grouped.has(release)) grouped.set(release, []);
  grouped.get(release).push(id);

  const constants = [];
  for (const chart of ref.difficulties) {
    const diff = chart.difficulty;
    if (diff < 0 || diff > 4) continue;
    const value = chart.level_value;
    ok(Number.isFinite(value) && value > 0, `Missing constant for ${id}:${diff}`);
    constants[diff] = value;
    const level = song?.levels[diff];
    if (!level?.enable) continue;
    const previous = level.level + level.levelDecimal / 100;
    if (previous !== value) changes.push([id, diff, previous, value]);
  }
  ok(
    [0, 1, 2, 3].every((level) => constants[level]),
    `Incomplete charts for ${id}`,
  );
  if (!song) {
    missing.push({
      musicId: id,
      name: official.title,
      artistName: official.artist,
      genre: genres[official.catname] ?? official.catname,
      constants,
    });
  }
}

const groups = [...grouped].sort(([a], [b]) => a.localeCompare(b));
const files = {
  'mate-plus.json': Object.fromEntries(groups),
  'supplement.json': missing,
  'level-changes.json': changes,
  '../jacket-files.json': jackets,
};

function formatRow(row) {
  if (Array.isArray(row)) return '[' + row.join(', ') + ']';
  return (
    '{ ' +
    Object.entries(row)
      .map(
        ([key, value]) =>
          JSON.stringify(key) +
          ': ' +
          (Array.isArray(value) ? formatRow(value) : JSON.stringify(value)),
      )
      .join(', ') +
    ' }'
  );
}

for (const [name, data] of Object.entries(files)) {
  const file = new URL(name, output);
  if (option !== '--write') {
    if (!isDeepStrictEqual(read(file), data)) {
      console.error(
        `Catalog drift detected in ${name}. Review the input versions before using --write.`,
      );
      process.exitCode = 1;
    }
    continue;
  }
  if (data === jackets) {
    writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
    continue;
  }
  // Keep each change on its own line and large ID lists readable in review.
  const lines = Array.isArray(data)
    ? data.map((row) => '  ' + formatRow(row))
    : groups.map(([code, ids]) => {
        const chunks = [];
        for (let i = 0; i < ids.length; i += 17) chunks.push(ids.slice(i, i + 17).join(', '));
        return `  "${code}": [\n    ${chunks.join(',\n    ')}\n  ]`;
      });
  const [start, end] = Array.isArray(data) ? '[]' : '{}';
  writeFileSync(file, start + '\n' + lines.join(',\n') + '\n' + end + '\n');
}

const count = groups.reduce((sum, [, ids]) => sum + ids.length, 0);
console.log(
  `${groups.length} releases • ${count} songs • ${count * 4} charts per tier • ${missing.length} supplements • ${changes.length} level changes • ${officialSongs.length} jackets`,
);
