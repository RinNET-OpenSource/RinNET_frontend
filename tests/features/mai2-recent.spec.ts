import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const card = { id: 1, extId: 12345678, default: true };
  const user = { id: 1, name: 'Fixture', roles: [], cards: [card], defaultCard: card, games: ['maimai2'] };
  await page.addInitScript((user) => {
    localStorage.setItem('currentAccount', JSON.stringify({ tokenType: 'Bearer', accessToken: 'fixture' }));
    localStorage.setItem('currentUser', JSON.stringify(user));
    localStorage.setItem('lang', 'zh');
    if (!localStorage.getItem('themeFamily')) localStorage.setItem('themeFamily', 'legacy');
    localStorage.setItem('dbVersion', '6');
  }, user);

  // Two attempts at the same chart must be distinguished by the selected playlog.
  const song = { musicId: 10002, name: 'Fixture Beta DX', details: [null, null, { levelDecimal: 110 }] };
  const play = {
    musicId: song.musicId, level: 2, trackNo: 2, playlogId: 102, placeName: 'Fixture Arcade',
    playDate: '2026-08-30T09:30:00+08:00', userPlayDate: '2026-08-30T09:30:00+08:00',
    playerNum: 1, isClear: true, comboStatus: 1, syncStatus: 0, achievement: 987_654, scoreRank: 9,
    deluxscore: 980, maxCombo: 341, totalCombo: 341, beforeRating: 14000, afterRating: 14003,
    isCriticalDisp: true, isFastLateDisp: true, fastCount: 12, lateCount: 18,
    isTap: true, tapCriticalPerfect: 205, tapPerfect: 10, tapGreat: 4, tapGood: 1, tapMiss: 0,
    isHold: true, holdCriticalPerfect: 37, holdPerfect: 2, holdGreat: 1, holdGood: 0, holdMiss: 0,
    isSlide: true, slideCriticalPerfect: 55, slidePerfect: 3, slideGreat: 2, slideGood: 0, slideMiss: 0,
    isTouch: true, touchCriticalPerfect: 13, touchPerfect: 1, touchGreat: 0, touchGood: 0, touchMiss: 0,
    isBreak: true, breakCriticalPerfect: 6, breakPerfect: 1, breakGreat: 0, breakGood: 0, breakMiss: 0,
  };
  const earlier = {
    ...play, playlogId: 101, trackNo: 1,
    playDate: '2026-08-30T09:26:00+08:00', userPlayDate: '2026-08-30T09:26:00+08:00',
    achievement: 970_005, scoreRank: 8, deluxscore: 960, tapCriticalPerfect: 185, tapPerfect: 30,
  };
  const unknown = {
    ...play, musicId: 110001, level: 9, playlogId: 99, isTouch: false, playerNum: 2, vsRank: 1,
    playedUserName1: 'Guest A', playedMusicLevel1: 9, maxSync: 201, totalSync: 554, syncStatus: 5,
    characterId1: 42, characterLevel1: 27, characterAwakening1: 2, afterRating: 13999,
  };
  const utage = { musicId: 100003, name: 'Fixture Utage', details: [{ levelDecimal: 142, utageKanji: '星' }] };
  const tour = {
    ...play, musicId: utage.musicId, level: 0, playlogId: 98,
    isAchieveNewRecord: true, isDeluxscoreNewRecord: true, beforeRating: 15999, afterRating: 16000,
    characterId1: 7, characterLevel1: 1, characterAwakening1: 0,
    characterId2: 42, characterLevel2: 27, characterAwakening2: 2,
    characterId3: 108, characterLevel3: 14, characterAwakening3: 1,
    characterId4: 1234, characterLevel4: 43, characterAwakening4: 4,
    characterId5: 5678, characterLevel5: 35, characterAwakening5: 3,
  };
  const fourth = { ...unknown, playlogId: 97, playerNum: 4, vsRank: 3 };
  const content = [play, earlier, unknown, tour, fourth];
  const responses: Record<string, unknown> = {
    '/api/account/status': { data: { banned: false, eulaRequired: false } },
    '/api/user/me': { status: { code: 92001 }, data: user },
    '/api/static/dbVersion': { state: 'Success', version: { major: 6 } },
    '/api/game/maimai2/data/musicList': [song, utage],
    '/api/game/maimai2/recent': { content, totalElements: content.length },
  };
  await page.route('/api/**', (route) => route.fulfill({
    json: responses[new URL(route.request().url()).pathname] ?? [],
  }));
  // Exercise the offline labels without sending test results to an image host.
  const blockedHosts = ['maimaidx.jp', 'maimaidx-eng.com'];
  await page.route((url) => blockedHosts.includes(url.hostname), (route) => route.abort());
  await page.route('**/assets/mai2/**', (route) => route.abort());
  await page.goto('/mai2/recent');
});

test('each recent play opens its own result and returns to the same list', async ({ page }) => {
  const cards = page.locator('.record > .panel');
  const details = cards.first().getByRole('button', { name: '详细信息' });
  await details.click();
  const dialog = page.getByRole('dialog');
  for (const [index, score, taps] of [[0, '98.7654', 205], [1, '97.0005', 185]] as const) {
    await cards.nth(index).getByRole('button', { name: '生成仿制界面' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Fixture Beta DX');
    await expect(dialog).toContainText(score);
    await expect(dialog).toContainText(index === 0 ? '980 / 1,023' : '960 / 1,023');
    await expect(dialog).toContainText(index === 0 ? 'TRACK 02' : 'TRACK 01');
    await expect(dialog.getByRole('row', { name: /TAP/ })).toContainText(String(taps));
    await expect(dialog.locator('.log-tour')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL('/mai2/recent');
    await expect(cards.nth(index).getByRole('button', { name: '生成仿制界面' })).toBeFocused();
    await expect(details).toHaveAttribute('aria-expanded', 'true');
  }
});

test('multiplayer preview works without catalog data or images', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: '生成仿制界面' }).nth(2).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('musicId:110001');
  await expect(dialog).toContainText('UTAGE');
  await expect(dialog).toContainText('Lv27');
  await expect(dialog).toContainText('201/554');
  await expect(dialog).toContainText('(-1)');
  await expect(dialog.getByRole('row', { name: /TOUCH/ }).getByRole('cell')).toHaveText(['', '', '', '', '']);
  const frame = dialog.locator('.log-frame');
  expect(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const name = dialog.getByText('Guest A');
  await expect(name).toBeVisible();
  await dialog.getByRole('button', { name: 'マッチングプレイヤーの表示' }).click();
  await expect(name).toBeHidden();
  const venue = dialog.getByText('Fixture Arcade');
  await expect(venue).toBeVisible();
  await dialog.getByRole('button', { name: '店舗名の表示' }).click();
  await expect(venue).toBeHidden();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});

test('level-zero UTAGE play shows all five tour members below the scores without images', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const card = page.locator('.record > .panel').filter({ hasText: 'Fixture Utage' });
  await expect(card).toContainText('U﹒TA﹒GE');
  await card.getByRole('button', { name: '生成仿制界面' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.log-track[data-diff="utage"] .log-utage')).toHaveText('星');
  const members = dialog.locator('.log-tour .log-member');
  await expect(members).toHaveCount(5);
  await expect(members.locator('.log-portrait')).toHaveText(['#7', '#42', '#108', '#1234', '#5678']);
  await expect(members.first().getByText('#7', { exact: true })).toBeVisible();
  await expect(members.locator('.log-awakening')).toHaveText(['★0', '★2', '★1', '★4', '★3']);
  const layout = await dialog.locator('.log-frame').evaluate((el) => ({
    overflow: el.scrollWidth - el.clientWidth,
    scoresBottom: el.querySelector('.log-max')!.getBoundingClientRect().bottom,
    tourTop: el.querySelector('.log-tour')!.getBoundingClientRect().top,
  }));
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.tourTop).toBeGreaterThanOrEqual(layout.scoresBottom);
});

test('Japanese title, tour badges and visibility controls work with images enabled', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 1050 });
  // Stand-ins with the same intrinsic sizes keep this test independent of the CDNs.
  const sizes: Record<string, [number, number]> = {
    'title_playlog.png': [524, 60], 'btn_off.png': [182, 82], 'btn_on.png': [182, 82],
    'reborn_star_base_01.png': [52, 28], 'dxstar_4.png': [94, 16], 'newrecord.png': [177, 29],
    'rating_base_rainbow_kiwami.png': [296, 86],
  };
  await page.route('**/assets/mai2/playlog-preview/**', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop()!;
    const size = sizes[file];
    if (!size) return route.abort();
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}"/>`,
    });
  });
  await page.locator('.record > .panel').filter({ hasText: 'Fixture Utage' })
    .getByRole('button', { name: '生成仿制界面' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByRole('img', { name: 'プレイ履歴' });
  await expect(title).toHaveAttribute('src', /\/assets\/mai2\/playlog-preview\/title_playlog\.png$/);
  await expect(title).toHaveCSS('width', '410px');
  await expect(dialog.locator('.log-awakening img')).toHaveCount(5);
  await expect(dialog.locator('.log-awakening').first()).toHaveText('0');
  await expect(dialog.locator('img.log-new')).toHaveCount(2);
  await expect(dialog.locator('img.log-stars')).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'RATING' })).toHaveAttribute('src', /rating_base_rainbow_kiwami\.png$/);
  const toggle = dialog.getByRole('button', { name: '店舗名の表示' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle.locator('img')).toHaveAttribute('src', /\/assets\/mai2\/playlog-preview\/btn_on\.png$/);
  await expect(dialog.getByText('Fixture Arcade')).toBeHidden();
});

test('portal themes preserve the Japanese record width, typography and portrait crop', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 1050 });
  await page.route('**/assets/mai2/chara/**', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>',
  }));
  for (const theme of ['legacy', 'liquefy', 'animal-island', 'ba']) {
    await page.evaluate((family) => localStorage.setItem('themeFamily', family), theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.locator('.record > .panel').filter({ hasText: 'Fixture Utage' })
      .getByRole('button', { name: '生成仿制界面' }).click();
    const record = page.locator('.mai2-playlog');
    await expect(record.locator('.log-track strong')).toHaveCSS('letter-spacing', 'normal');
    await expect(record.locator('.log-achievement')).toHaveCSS('font-size', '29px');
    await expect(record.locator('.log-achievement span')).toHaveCSS('font-size', '20px');
    await expect(record.locator('.log-portrait img').first()).toBeVisible();
    // Measure rendered pixels after the dialog's entrance animation, including the 1:2 crop.
    await expect.poll(() => record.evaluate((el) => {
      const slot = el.querySelector('.log-member')!.getBoundingClientRect();
      const crop = el.querySelector('.log-portrait')!.getBoundingClientRect();
      const image = el.querySelector('.log-portrait img')!.getBoundingClientRect();
      return [el.getBoundingClientRect().width, crop.width, crop.height, image.width,
        image.left - crop.left, image.top - crop.top, crop.top - slot.top];
    }), { message: theme }).toEqual([480, 72, 72.5, 128, -28, -12.5, 14]);
  }
});

test('labels remain readable while artwork is pending and after a failed load', async ({ page }) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => { resume = resolve; });
  await page.route('**/assets/mai2/playlog-preview/**', async (route) => {
    await gate;
    return route.abort();
  });
  const card = page.locator('.record > .panel').last();
  await expect(card.getByText('4th')).toBeVisible();
  await card.getByRole('button', { name: '生成仿制界面' }).click();
  const dialog = page.getByRole('dialog');
  const pending = dialog.locator('img[hidden][alt="TAP"]');
  try {
    await expect(pending).toHaveCount(1);
    for (const label of ['CRITICAL PERFECT', 'TAP', 'MAX COMBO', 'MAX SYNC', '4th']) {
      await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    }
  } finally {
    resume();
  }
  await expect(pending).toHaveCount(0);
  await expect(dialog.getByRole('rowheader', { name: 'TAP' })).toBeVisible();
  await expect(dialog.getByText('4th')).toBeVisible();
});
