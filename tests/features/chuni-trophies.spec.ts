import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const roster = JSON.parse(
  readFileSync(
    new URL('../../src/features/chuni/trophies/mate-plus.json', import.meta.url),
    'utf8',
  ),
) as Record<string, number[]>;
const mate = roster['v2 2.50.00'];
const missing = [3018, 3076, 3077, 3078, 3080, 3081, 3082, 3083, 3084];
const card = { id: 1, extId: 12345678, default: true, cardExternalList: [] };
const user = {
  id: 42,
  name: 'Test',
  username: 'Test',
  defaultCard: card,
  cards: [card],
  games: ['chusan'],
  roles: [],
  keychips: [],
  userTrustKeychips: [],
  oauth2s: [],
};

function best(
  musicId: number,
  level: number,
  scoreMax: number,
  isAllJustice = false,
  fullChain = 0,
) {
  return { musicId, level, scoreMax, isAllJustice, isFullCombo: true, fullChain, playCount: 1 };
}

function song(musicId: number, releaseVersion: string) {
  return {
    musicId,
    releaseVersion,
    artistName: 'Test producer',
    name: musicId === 242 ? 'Garakuta remix' : `Track ${musicId}`,
    levels: [0, 1, 2, 3, 4].map((diff) => ({
      diff,
      enable: true,
      level: 10 + diff,
      levelDecimal: musicId === 47 ? 40 : 0,
    })),
  };
}

async function prepare(
  page: Page,
  options: {
    updated?: boolean;
    english?: boolean;
    noCard?: boolean;
    failOwnership?: boolean;
  } = {},
) {
  const fixture = options.noCard ? { ...user, cards: [], defaultCard: null } : user;
  const songs = Object.entries(roster).flatMap(([release, ids]) =>
    ids.filter((id) => options.updated || !missing.includes(id)).map((id) => song(id, release)),
  );
  for (const id of [50, 81, 2490, 2494, 8024, 3115]) songs.push(song(id, 'v2 2.50.00'));

  const log = { exports: 0, ownership: 0, writes: [] as string[], songCalls: [] as string[] };
  const payload = {
    userMusicDetailList: [
      best(242, 0, 975000, false, 1),
      best(242, 1, 1007499, true),
      best(242, 2, 1007500, false, 2),
      best(242, 3, 974999),
      best(242, 3, 940000, false, 3),
      best(242, 4, 1010000, true, 3),
      best(8024, 5, 1010000, true, 3),
      best(2494, 3, 1010000, true, 2),
      best(3115, 3, 1010000, true, 3),
      best(50, 1, 1010000, true, 3),
      { ...best(3005, 0, 0), playCount: 0 },
    ],
    userItemList: [
      { itemId: 8754, itemKind: 3 },
      { itemId: 10510, itemKind: 1 },
    ],
  };
  const response = { value: payload as unknown, status: 200 };
  await page.addInitScript(
    ({ fixture, lang }) => {
      localStorage.setItem(
        'currentAccount',
        JSON.stringify({
          tokenType: 'Bearer',
          accessToken: 'fixture',
          refreshToken: 'fixture',
        }),
      );
      localStorage.setItem('currentUser', JSON.stringify(fixture));
      localStorage.setItem('lang', lang);
      localStorage.setItem('themeFamily', 'legacy');
      localStorage.setItem('dbVersion', '386');
    },
    { fixture, lang: options.english ? 'en' : 'zh' },
  );

  await page.route('**/*', async (route) => {
    const { hostname, pathname, searchParams } = new URL(route.request().url());
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') return route.abort();
    if (!pathname.startsWith('/api/')) return route.continue();
    if (route.request().method() !== 'GET') log.writes.push(pathname);
    const api = '/api/game/chuni/v2/';
    let json: unknown = [];
    if (pathname === '/api/account/status') {
      json = { status: { code: 92001 }, data: { banned: false, eulaRequired: false } };
    }
    if (pathname === '/api/user/me') json = { status: { code: 92001 }, data: fixture };
    if (pathname === '/api/static/dbVersion') json = { state: 'SUCCESS', version: { major: 386 } };
    if (pathname === api + 'data/music') json = songs;
    if (pathname === api + 'data/trophy')
      json = [
        { id: 8754, name: 'Spirit of ORIGIN' },
        { id: 10510, name: 'Spirit of X-VERSE-X' },
        { id: 10567, name: 'CHUNITHM Mate' },
        { id: 5674, name: 'Forever and…' },
        ...(options.updated ? [{ id: 12345, name: 'Mate FOREVER' }] : []),
      ];
    if (pathname === api + 'export') {
      expect(searchParams.get('aimeId')).toBe(String(card.extId));
      log.exports++;
      return route.fulfill({ json: response.value, status: response.status });
    }
    if (pathname === api + 'item/3') {
      log.ownership++;
      if (options.failOwnership) return route.fulfill({ status: 503, json: {} });
      json = [{ itemId: 12345 }];
    }
    if (pathname.startsWith(api + 'song/')) log.songCalls.push(pathname);
    return route.fulfill({ json });
  });
  return { payload, response, log, songs };
}

const path = '/chuni/v2/trophies';
const expectedSongs = [
  82, 106, 76, 102, 69, 75, 85, 103, 81, 105, 67, 48, 64, 73, 67, 59, 69, 75, 67, 73, 47, 93,
];

test('Mate PLUS roster and all 88 targets use current regular charts only', async ({ page }) => {
  const { log } = await prepare(page);
  const ids = Object.values(roster).flat();
  expect(ids.length).toBe(1686);
  expect(new Set(ids).size).toBe(ids.length);
  expect(mate).toContain(242);
  for (const id of [50, 81, 2490, 2494, 8024, 3115]) expect(ids).not.toContain(id);
  await page.goto(path);
  await expect(page.getByRole('combobox', { name: '称号所属代' })).toHaveValue('MATE');
  await expect(page.locator('.vt-heading button')).toHaveText(['刷新成绩']);
  await expect(page.locator('.vt-switch')).not.toContainText(/每档|JP · Mate PLUS/);
  await expect(page.locator('.vt-matches')).toHaveText('82 首');
  await expect(page.locator('.vt-card .vt-values')).toHaveText([
    '0.9%3 / 328',
    '0.3%1 / 328',
    '0.3%1 / 328',
    '0.9%3 / 328',
  ]);
  await expect(page.locator('.vt-note')).toContainText('36 张谱面待确认');
  await expect(page.locator('.vt-card .vt-ownership').first()).toContainText('持有未知');
  await page.getByRole('button', { name: '全部称号' }).click();
  const summaries = page.locator('.vt-summary');
  await expect(summaries).toHaveCount(22);
  await expect(page.locator('.vt-mini')).toHaveCount(88);
  expect(await page.locator('.vt-summary .vt-total').allTextContents()).toEqual(
    expectedSongs.flatMap((songs) => Array(4).fill(` / ${songs * 4}`)),
  );
  await expect(summaries.last().locator('.vt-mini').first()).toContainText('已获得');
  await expect(summaries.nth(1).locator('.vt-mini').first()).toContainText('未获得');
  await summaries.last().locator('.vt-mini').first().click();
  await expect(page.locator('.vt-release select')).toHaveValue('ORIGIN');
  await expect(page.locator('.vt-heading h1')).toBeInViewport();
  await expect(page.locator('.vt-card').first()).toContainText('0 / 372');
  await page.getByRole('searchbox').fill('Track 47');
  await expect(page.locator('[data-music-id="47"] .vt-chart').nth(3)).toContainText('13.5');
  expect(log).toEqual({ exports: 1, ownership: 0, writes: [], songCalls: [] });
});

test('filters show unverified and unplayed separately, score gap and ULTIMA drawer', async ({
  page,
}) => {
  const { log } = await prepare(page);
  await page.goto(path);
  const rows = page.locator('.vt-row');
  const status = page.getByLabel('达成状态', { exact: true });
  await page.locator('.vt-note button').click();
  await expect(rows).toHaveCount(9);
  await expect(page.locator('.vt-chart[data-state="Unknown"]')).toHaveCount(36);
  await expect(page.locator('.vt-chart .vt-status').first()).toHaveText('待确认');
  await page.getByRole('searchbox').fill('星界');
  await expect(rows).toHaveCount(1);
  await expect(rows.locator('.vt-chart')).toHaveCount(4);
  await rows.locator('.vt-chart').last().click();
  await expect(page.getByRole('dialog')).toContainText('Ultima 15.6');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: '清除筛选' }).click();
  await page.getByLabel('难度', { exact: true }).selectOption('3');
  await status.selectOption('Remaining');
  await page.getByRole('searchbox').fill('Ｇａｒａｋｕｔａ');
  await expect(rows).toHaveCount(1);
  await expect(rows.locator('.vt-chart').last()).toContainText('−1');
  await status.selectOption('Unplayed');
  await expect(rows).toHaveCount(0);
  await page.getByRole('searchbox').fill('3005');
  await expect(rows).toHaveCount(1);
  expect(log.exports).toBe(1);
  expect(log.songCalls).toHaveLength(1);
});

test('updated catalogs take precedence, refresh and independent lamps stay accurate', async ({
  page,
}) => {
  const { response, log } = await prepare(page, { updated: true });
  response.value = {
    data: {
      userMusicDetailList: mate.flatMap((id) =>
        [0, 1, 2, 3].map((level) => best(id, level, 1010000, false, 0)),
      ),
    },
  };
  await page.goto(path);
  const cards = page.locator('.vt-card');
  await expect(cards.nth(2)).toContainText('328 / 328');
  await expect(cards.nth(2)).toContainText('全部达成');
  await expect(cards.nth(3)).toContainText('0 / 328');
  await expect(cards.nth(3)).toContainText('已获得');
  await expect(page.locator('.vt-note')).toHaveCount(0);
  await page.getByRole('searchbox').fill('3018');
  await expect(page.locator('.vt-row')).toContainText('Track 3018');
  await expect(page.locator('.vt-extra')).toHaveCount(0);
  response.value = { userMusicDetailList: [{ musicId: 3018, level: 3, scoreMax: 1007500 }] };
  await page.getByRole('button', { name: '刷新成绩' }).click();
  await expect(cards.nth(1)).toContainText('1 / 328');
  await expect(cards.nth(2)).toContainText('待确认 1');
  await expect(cards.nth(3)).toContainText('待确认 1');
  expect(log.ownership).toBe(2);
  expect(log.exports).toBe(2);
});

test('invalid export does not turn into zero progress, retry works without item data', async ({
  page,
}) => {
  const { response } = await prepare(page, { failOwnership: true });
  response.value = { data: { userPlaylogList: [] } };
  await page.goto(path);
  await expect(page.locator('.vt-page [role=alert]')).toBeVisible();
  await expect(page.locator('.vt-card')).toHaveCount(0);
  response.value = { userMusicDetailList: [] };
  await page.getByRole('button', { name: '刷新成绩' }).click();
  await expect(page.locator('.vt-card').first()).toContainText('0 / 328');
  await page.getByLabel('称号所属代').selectOption('ORIGIN');
  await expect(page.locator('.vt-card').first()).toContainText('持有未知');
});

test('mobile English view navigates and fits narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await prepare(page, { english: true });
  await page.goto(path);
  await expect(page.locator('.vt-heading h1')).toHaveText('Version trophy progress');
  const totals = page.locator('.vt-columns small');
  await expect(totals.first()).toBeVisible();
  await expect(totals).toHaveText(['1/82', '1/82', '1/82', '0/82']);
  await page.getByRole('button', { name: 'All trophies' }).click();
  await page.locator('.vt-summary').last().locator('.vt-mini').last().click();
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('ORIGIN FOREVER');
  await expect(page.locator('.vt-heading button')).toHaveText(['Refresh scores']);
  await expect(page.locator('.vt-switch')).not.toContainText(/charts per tier|JP · Mate PLUS/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(
    await page.locator('.vt-heading').evaluate((el) => el.getBoundingClientRect().top),
  ).toBeGreaterThan(0);
});

test('supplemental charts accept scores and preserve unknowns without storing the export', async ({
  page,
}) => {
  const { response, log } = await prepare(page);
  response.value = {
    userData: { userName: 'export-only-marker' },
    userMusicDetailList: [
      { musicId: '3078', level: '3', scoreMax: '1007500', isAllJustice: 'true', fullChain: '1' },
      best(3078, 4, 1010000, true, 3),
      best(3018, 2, 974999),
    ],
    userItemList: [],
  };
  await page.goto(path + '?release=MATE&tier=Forever');
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('1 / 328');
  // Two reported songs cover eight ordinary charts. The seven unreported songs remain unknown.
  await expect(page.locator('.vt-note')).toContainText('28 张谱面待确认');
  await page.getByLabel('达成状态', { exact: true }).selectOption('Achieved');
  await expect(page.locator('.vt-row')).toHaveCount(1);
  await expect(page.locator('.vt-row')).toContainText('星界のプレアデス');
  await expect(page.locator('.vt-chart[data-state="Achieved"]')).toContainText('1,007,500');
  await expect(page.locator('.vt-chart[data-state="Unplayed"]')).toHaveCount(3);
  await expect(page.locator('.vt-chart[data-state="Unknown"]')).toHaveCount(0);
  await page.locator('.vt-card[data-tier="Legend"]').click();
  await expect(page.locator('.vt-row')).toContainText('星界のプレアデス');
  await page.locator('.vt-card[data-tier="Spirit"]').click();
  await page.getByLabel('达成状态', { exact: true }).selectOption('Remaining');
  await page.getByRole('searchbox').fill('3018');
  await expect(page.locator('.vt-row')).toContainText('PEACE BREAKER');
  await expect(page.locator('.vt-chart[data-state="Remaining"]')).toContainText('−1');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toMatch(
    /export-only-marker|userMusicDetailList/,
  );
  expect(log).toEqual({ exports: 1, ownership: 0, writes: [], songCalls: [] });
});

test('reveals chart states, counts real zero-score plays, and keeps chain separate from maxChain', async ({
  page,
}) => {
  const { response } = await prepare(page);
  response.value = {
    userMusicDetailList: [
      ...missing.map((id) => best(id, 3, 1007500, true)),
      best(3078, 4, 1010000, true, 3),
      { ...best(242, 0, 0), isFullCombo: false },
      { ...best(242, 2, 1007499), maxChain: 1234 },
    ],
    userItemList: [],
  };
  await page.goto(path + '?tier=Tribute');
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('9 / 328');
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('还差 319 张');
  await expect(page.locator('.vt-note')).toHaveCount(0);
  await page.getByRole('searchbox').fill('Garakuta');
  const tiles = page.locator('.vt-chart');
  await expect(tiles.locator('.vt-status')).toHaveText(['未达成', '未游玩', '未达成', '未游玩']);
  await expect(tiles.first().locator('.vt-score')).toHaveText('0');
  await expect(tiles.first().locator('.vt-gap')).toHaveText('−1,007,500');
  await expect(tiles.nth(2)).toHaveAccessibleName(/未达成.*还差 1 分/);
  await page.locator('.vt-card[data-tier="Spirit"]').click();
  await expect(tiles.nth(2).locator('.vt-status')).toHaveText('🎉已达成');
  await expect(tiles.nth(2).locator('.vt-gap')).toHaveCount(0);
  await page.locator('.vt-card[data-tier="Forever"]').click();
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('0 / 328');
  await expect(tiles.nth(2).locator('.vt-status')).toHaveText('未达成');
});

test('sorts the entire filtered list by chart constant, with stable ties and missing values last', async ({
  page,
}) => {
  const { songs, log } = await prepare(page);
  const levels = (id: number) => songs.find((song) => song.musicId === id)!.levels;
  levels(3005)[3].enable = false;
  levels(3006)[3].levelDecimal = 80;
  levels(3007)[3].levelDecimal = 70;
  levels(3009)[3].levelDecimal = 70;
  levels(3005)[2].levelDecimal = 90;
  levels(3007)[2].levelDecimal = 30;
  await page.goto(path);
  const sort = page.locator('.vt-sort');
  const rows = page.locator('.vt-row');
  const ids = () =>
    rows.evaluateAll((list) => list.map((el) => Number(el.getAttribute('data-music-id'))));
  await expect(sort).toHaveAccessibleName(/MASTER 定数降序/);
  await expect(rows.first()).toHaveAttribute('data-music-id', '3018');
  expect((await ids()).slice(0, 2)).toEqual([3018, 3077]);
  await page.locator('.vt-pagination').getByRole('button', { name: '2', exact: true }).click();
  await expect(page.locator('.vt-pagination [aria-current=page]')).toHaveText('2');
  await sort.click();
  await expect(sort).toHaveAccessibleName(/MASTER 定数升序/);
  await expect(page.locator('.vt-pagination [aria-current=page]')).toHaveText('1');
  await expect(rows.first()).toHaveAttribute('data-music-id', '242');
  await page.getByRole('searchbox').fill('Track 300');
  await expect(rows).toHaveCount(4);
  expect(await ids()).toEqual([3007, 3009, 3006, 3005]);
  await sort.click();
  expect(await ids()).toEqual([3006, 3007, 3009, 3005]);
  await page.getByLabel('难度', { exact: true }).selectOption('2');
  await expect(sort).toHaveAccessibleName(/EXPERT 定数降序/);
  expect(await ids()).toEqual([3005, 3007, 3006, 3009]);
  await sort.click();
  expect(await ids()).toEqual([3006, 3009, 3007, 3005]);
  await page.getByRole('button', { name: '清除筛选' }).click();
  await expect(sort).toHaveAccessibleName(/MASTER 定数降序/);
  expect(log.exports).toBe(1);
});

test('MASTER confirmation changes the scope, never the inventory or the score request', async ({
  page,
}) => {
  const { response, log } = await prepare(page);
  response.value = {
    userMusicDetailList: [
      ...mate.map((id, i) => best(id, 3, 1007500, i < 63)),
      best(242, 2, 1007500),
      best(242, 4, 1010000, true, 3),
    ],
    userItemList: [],
  };
  await page.goto(path + '?tier=Tribute');
  const states = page.locator('.vt-card .vt-ownership');
  const values = page.locator('.vt-card .vt-values');
  const expected = ['已确认', '已确认', '持有未知', '持有未知'];
  await expect(states).toHaveText(expected);
  await expect(values).toHaveText(['25.3%83 / 328', '25.3%83 / 328', '19.2%63 / 328', '0%0 / 328']);
  await page.getByLabel('难度', { exact: true }).selectOption('2');
  await page.getByLabel('达成状态', { exact: true }).selectOption('Remaining');
  await page.getByRole('button', { name: /确认.*MASTER/ }).click();
  await expect(values).toHaveText(['100%82 / 82', '100%82 / 82', '76.8%63 / 82', '0%0 / 82']);
  await expect(states).toHaveText(expected);
  await expect(page.locator('.vt-empty')).toContainText('全部目标谱面均已达成');
  await expect(page.getByLabel('难度', { exact: true })).toHaveCount(0);
  await expect(page.locator('.vt-sort')).toHaveAccessibleName(/MASTER 定数降序/);
  await page.locator('.vt-card[data-tier="Legend"]').click();
  await expect(page.locator('.vt-matches')).toHaveText('19 首');
  await expect(page.locator('.vt-columns small')).toHaveText(['63/82']);
  await expect(page.locator('.vt-row .vt-chart:not([data-level="3"])')).toHaveCount(0);
  await expect(page.locator('.vt-row .vt-chart[data-state="Remaining"]')).toHaveCount(12);
  await page.locator('.vt-sort').click();
  await expect(page.locator('.vt-sort')).toHaveAccessibleName(/MASTER 定数升序/);
  await page.getByRole('button', { name: /获得.*BAS/ }).click();
  await expect(page.getByLabel('难度', { exact: true })).toHaveValue('2');
  await expect(page.locator('.vt-sort')).toHaveAccessibleName(/EXPERT 定数升序/);
  await expect(page.locator('.vt-columns small')).toHaveCount(4);
  await expect(states).toHaveText(expected);
  expect(log).toEqual({ exports: 1, ownership: 0, writes: [], songCalls: [] });
});

test('ownership wins, unknown MASTER lamps never confirm, and the overview follows both modes', async ({
  page,
}) => {
  const { response, log } = await prepare(page, { updated: true });
  response.value = {
    userMusicDetailList: mate.map((id, i) => ({
      ...best(id, 3, 1007500, true, 2),
      ...(i === 0 && { isAllJustice: undefined }),
    })),
    userItemList: [{ itemKind: 3, itemId: 12345, isValid: true }],
  };
  await page.goto(path + '?mode=confirm&tier=Legend');
  await expect(page.locator('.vt-card .vt-ownership')).toHaveText([
    '已确认',
    '已确认',
    '持有未知',
    '已获得',
  ]);
  await expect(page.locator('.vt-note')).toContainText('1 张谱面待确认');
  await page.locator('.vt-note button').click();
  await expect(page.locator('.vt-chart')).toHaveCount(1);
  await expect(page.locator('.vt-chart')).toHaveAttribute('data-state', 'Unknown');
  await page.getByRole('button', { name: '全部称号' }).click();
  await expect(page.locator('.vt-overview > p')).toContainText('1686 张谱面');
  await expect(page.locator('.vt-mini .vt-total')).toHaveText(
    expectedSongs.flatMap((count) => Array(4).fill(` / ${count}`)),
  );
  await expect(page.locator('.vt-mini .vt-ownership').first()).toHaveText('已确认');
  await expect(page.locator('.vt-summary').last().locator('.vt-ownership').first()).toHaveText(
    '未获得',
  );
  await page.getByRole('button', { name: /获得.*BAS/ }).click();
  await expect(page.locator('.vt-overview > p')).toContainText('6744 张谱面');
  await expect(page.locator('.vt-mini').first()).toContainText('82 / 328');
  await page.getByRole('button', { name: /确认.*MASTER/ }).click();
  await page.locator('.vt-mini[data-tier="Forever"]').first().click();
  await expect(page.locator('.vt-songs')).toHaveAttribute('data-mode', 'confirm');
  await expect(page.locator('.vt-card[aria-pressed=true]')).toContainText('已获得');
  await expect(page).toHaveURL(/mode=confirm/);
  expect(log.exports).toBe(1);
  response.value = {
    userMusicDetailList: mate.map((id) => best(id, 3, 1007500, true, 1)),
    userItemList: [{ itemKind: 3, itemId: 12345, isValid: false }],
  };
  await page.getByRole('button', { name: '刷新成绩' }).click();
  await expect(page.locator('.vt-card .vt-ownership')).toHaveText(Array(4).fill('已确认'));
  expect(log.exports).toBe(2);
  expect(log.writes).toEqual([]);
});

test('unknown counts only include the selected scope and English MASTER cards fit on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await prepare(page, { english: true });
  await page.goto(path);
  await expect(page.locator('.vt-note')).toContainText('36 unverified');
  await page.getByRole('button', { name: /Confirm.*MASTER/ }).click();
  await expect(page.locator('.vt-note')).toContainText('9 unverified');
  await page.locator('.vt-note button').click();
  await expect(page.locator('.vt-chart')).toHaveCount(9);
  await expect(page.locator('.vt-chart[data-level="3"]')).toHaveCount(9);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('searchbox').fill('Garakuta');
  await expect(page.locator('.vt-chart .vt-gap')).toHaveText('−1');
  await expect(page.locator('.vt-chart')).toHaveAccessibleName(/MASTER.*Incomplete/);
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

const sampleImage = { path: 'public/assets/turtle.svg', contentType: 'image/svg+xml' };
const cdnJackets = 'https://rinnet.stehp.cn/assets/chuni/jacket/';
const officialJackets = 'https://new.chunithm-net.com/chuni-mobile/html/mobile/img/';

test('the primary jacket is preferred and the official index covers the entire roster', async ({
  page,
}) => {
  const files = JSON.parse(
    readFileSync(new URL('../../src/features/chuni/jacket-files.json', import.meta.url), 'utf8'),
  );
  const invalid = Object.values(roster)
    .flat()
    .filter((id) => !/^[a-f0-9]{16}\.jpg$/.test(files[id]));
  expect(invalid).toEqual([]);
  await prepare(page);
  const external: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(officialJackets) || request.url().includes('jacket-files.json'))
      external.push(request.url());
  });
  await page.route(cdnJackets + '**', (route) => route.fulfill(sampleImage));
  await page.goto(path);
  const first = page.locator('.vt-jacket img').first();
  await expect(first).toHaveAttribute(
    'src',
    /^https:\/\/rinnet\.stehp\.cn\/.*CHU_UI_Jacket_3018\.webp$/,
  );
  await expect
    .poll(() => first.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  expect(external).toEqual([]);
});

test('failed jackets use SEGA anonymously, skip a failing CDN, and stop at the note placeholder', async ({
  page,
}) => {
  const { log } = await prepare(page);
  const primary: string[] = [];
  const backups: string[] = [];
  await page.route(cdnJackets + '**', (route) => {
    primary.push(route.request().url());
    return route.abort();
  });
  await page.route(officialJackets + '**', (route) => {
    const request = route.request();
    const name = request.url().slice(officialJackets.length);
    backups.push(name);
    expect(name).toMatch(/^[a-f0-9]{16}\.jpg$/);
    expect(request.headers().authorization).toBeUndefined();
    if (name === '0a3d7b00000922f8.jpg') return route.abort();
    return route.fulfill(sampleImage);
  });
  await page.goto(path);
  const first = page.locator('.vt-jacket img').first();
  await expect(first).toHaveAttribute('src', officialJackets + '035326ba20bfe6e3.jpg');
  await expect(first).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect.poll(() => new Set(primary).size).toBeGreaterThanOrEqual(3);
  await page.getByRole('searchbox').fill('Garakuta');
  const target = page.locator('[data-music-id="242"] .vt-jacket');
  await expect(target.locator('svg')).toBeVisible();
  await expect.poll(() => backups.includes('0a3d7b00000922f8.jpg')).toBe(true);
  await expect(target.locator('img')).toHaveCount(0);
  await page.getByRole('searchbox').fill('星界');
  await expect(first).toHaveAttribute('src', officialJackets + 'ed92466dd6f9fe3c.jpg');
  await page.locator('.vt-chart').last().click();
  await expect(page.getByRole('dialog').locator('.music-img')).toHaveAttribute(
    'src',
    officialJackets + 'ed92466dd6f9fe3c.jpg',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.locator('.vt-release select').selectOption('ORIGIN');
  await page.getByRole('searchbox').fill('Track 180');
  await expect(first).toHaveAttribute('src', officialJackets + 'a732d43fd2a11e8f.jpg');
  expect(primary).not.toContain(cdnJackets + 'CHU_UI_Jacket_0180.webp');
  expect(log.exports).toBe(1);
  expect(log.writes).toEqual([]);
});

test('no default card makes no score request', async ({ page }) => {
  const { log } = await prepare(page, { noCard: true });
  await page.goto(path);
  await expect(page.locator('.vt-page [role=status]')).toContainText('默认 Aime 卡');
  expect(log.exports).toBe(0);
});
