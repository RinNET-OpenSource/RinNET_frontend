import { expect, test } from '@playwright/test';

const card = { id: 1, extId: 12345678, default: true };
const user = { id: 1, name: 'Fixture', roles: [], cards: [card], defaultCard: card, games: ['maimai2'] };

function chart(diff: number, levelDecimal: number) {
  return {
    diff, levelDecimal, tapCount: 100, holdCount: 20, slideCount: 10,
    touchCount: 5, breakCount: 5, noteDesigner: 'Fixture Designer',
  };
}

const keyedSong = {
  musicId: 10044, name: 'Keyed charts', artistName: 'Fixture', romVersion: 2000,
  details: { 4: chart(4, 142), 2: chart(2, 95), 1: null },
};
const arraySong = {
  musicId: 10045, name: 'Array charts', artistName: 'Fixture', romVersion: 3000,
  details: [null, null, chart(2, 89)],
};

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.addInitScript((user) => {
    localStorage.setItem('currentAccount', JSON.stringify({ tokenType: 'Bearer', accessToken: 'fixture' }));
    localStorage.setItem('currentUser', JSON.stringify(user));
    localStorage.setItem('lang', 'zh');
    localStorage.setItem('themeFamily', 'legacy');
    localStorage.setItem('dbVersion', '6');
  }, user);

  const responses: Record<string, unknown> = {
    '/api/account/status': { data: { banned: false, eulaRequired: false } },
    '/api/user/me': { status: { code: 92001 }, data: user },
    '/api/static/dbVersion': { state: 'Success', version: { major: 6 } },
    '/api/game/maimai2/data/musicList': [keyedSong, arraySong],
    '/api/game/maimai2/data/music': keyedSong,
    '/api/game/maimai2/userCircleInfo': {
      status: { code: 92001 },
      data: { circleChallenge: { musicId: keyedSong.musicId, achievement: 8_123_450 } },
    },
  };
  await page.route('**/*', (route) => {
    const { origin: requestOrigin, pathname } = new URL(route.request().url());
    if (requestOrigin !== origin || route.request().method() !== 'GET') return route.abort();
    if (pathname.startsWith('/api/')) return route.fulfill({ json: responses[pathname] ?? [] });
    return route.continue();
  });
});

test('song list keeps difficulty indexes and chart constants from the cached catalog', async ({ page }) => {
  await page.goto('/mai2/songlist');
  const keyed = page.locator('.song-info').filter({ hasText: keyedSong.name });
  const array = page.locator('.song-info').filter({ hasText: arraySong.name });
  await expect(keyed).toBeVisible();

  // Force the reload to rely on the existing IndexedDB rows.
  await page.route('**/api/game/maimai2/data/musicList', (route) => route.fulfill({ status: 503 }));
  await page.reload();
  await expect(keyed.locator('.difficulty')).toHaveText(['9.5', '14.2']);
  await expect(keyed.locator('.difficulty-expert')).toHaveText('9.5');
  await expect(keyed.locator('.difficulty-remaster')).toHaveText('14.2');
  await expect(array.locator('.difficulty-expert')).toHaveText('8.9');

  await page.getByRole('combobox').selectOption({ label: 'Expert' });
  await expect(page.locator('.song-info-title')).toHaveText([/Keyed charts/, /Array charts/]);
  await keyed.click();
  const detail = page.getByRole('dialog');
  await expect(detail.getByText('Expert 9.5', { exact: true })).toBeVisible();
  await expect(detail.getByText('Re:Master 14.2', { exact: true })).toBeVisible();
});

test('circle challenge shows chart constants from the keyed single-song response', async ({ page }) => {
  await page.goto('/mai2/circle');
  await expect(page.getByRole('heading', { name: keyedSong.name })).toBeVisible();
  await expect(page.getByText('Expert 9.5 / Re:Master 14.2', { exact: true })).toBeVisible();
});
