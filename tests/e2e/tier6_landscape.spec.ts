import { expect, test, assertNoHorizontalOverflow } from './helpers';

const FRIEND_LINK = `/#mapa=1.h.1e224614125850 58.${Buffer.from('Horvi').toString('base64url')}`.replace(' ', '');

async function fillQuick(page: import('@playwright/test').Page) {
  const pattern = [4, 4, 2, 3, 5, 4, 2, 4];
  for (let i = 0; i < 32; i += 1) {
    await expect(page.getByTestId('quiz-counter')).toContainText(`Otázka ${i + 1} z 32`);
    await page.getByTestId(`likert-option-${pattern[i % pattern.length]}`).click();
    if (i === 31 && (await page.getByTestId('quiz-view').isVisible())) {
      await page.getByTestId('quiz-next-btn').click({ timeout: 1500 }).catch(() => undefined);
    }
  }
  await expect(page.getByTestId('report-view')).toBeVisible();
}

test.describe('Krajina, portrét a porovnání', () => {
  test('mapa se nakreslí, vrchol po klepnutí ukáže význam a portrét je kompletní', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('landing-findings')).toContainText('Sangvinik, cholerik');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('hero-traits')).toContainText('Temperament');
    await expect(page.getByTestId('hero-traits').getByRole('link')).toHaveAttribute(
      'href',
      '#sekce-portret',
    );
    const map = page.getByTestId('archetype-hero').getByTestId('terrain-map');
    await expect(map).toBeVisible();
    await expect
      .poll(() =>
        map.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
          const { data } = canvas
            .getContext('2d')!
            .getImageData(0, 0, canvas.width, canvas.height);
          const colors = new Set<number>();
          for (let i = 0; i < data.length; i += 4 * 997) {
            colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
          }
          return colors.size;
        }),
      )
      .toBeGreaterThan(50);

    await page.getByTestId('terrain-peak-conscientiousness').click();
    await expect(page.getByTestId('peak-detail')).toContainText('Systematický a disciplinovaný');

    const portrait = page.getByTestId('portrait-section');
    await expect(portrait).toContainText('Není to psychologický posudek');
    await expect(portrait.getByTestId('portrait-temperament')).toContainText(
      /Sangvinik|Cholerik|Flegmatik|Melancholik|Vyrovnaná směs/,
    );
    for (const id of ['thinking', 'drives', 'conflict', 'letters'] as const) {
      await expect(portrait.getByTestId(`portrait-${id}`)).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, 'tier6:report');
    runtimeMonitor.assertClean('tier6:report');
  });

  test('odkaz od kamaráda vede přes test až k porovnání a přežije obnovení stránky', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto(FRIEND_LINK);
    await expect(page.getByTestId('pair-view')).toContainText('Horvi vám posílá svou mapu');
    await page.getByTestId('pair-start-quick').click();
    await fillQuick(page);
    await page.getByTestId('friend-open-btn').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vy a Horvi');
    await expect(page.getByTestId('pair-shared')).toBeVisible();
    await expect(page.getByTestId('pair-different')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'tier6:pair');

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vy a Horvi');

    // Navigace v reportu přepíše adresu, pozvánka přesto musí vydržet.
    await page.getByTestId('pair-back-btn').click();
    await page.getByRole('button', { name: /^Otevřít výsledek/ }).first().click();
    await page.getByRole('link', { name: 'Kontrasty' }).click();
    await page.evaluate(() => document.fonts.ready);
    await page.reload();
    await expect(page.getByTestId('friend-banner')).toContainText('Horvi');
    runtimeMonitor.assertClean('tier6:pair');
  });

  test('poškozený odkaz vysvětlí, co dělat, a nic nerozbije', async ({ page }) => {
    await page.goto('/#mapa=1.h.zzzz');
    await expect(page.getByRole('alert')).toContainText('Odkaz na mapu není celý');
    await expect(page.getByTestId('start-quick-btn')).toBeVisible();
  });

  test('odkaz ke sdílení se zkopíruje a obrázek mapy se stáhne', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { copied: string }).copied = text;
          },
        },
      });
    });
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();
    await fillQuick(page);
    await page.getByTestId('share-name-input').fill('Míša');
    await page.getByTestId('share-link-btn').click();
    await expect(page.getByTestId('share-message')).toContainText('zkopírovaný');
    const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
    expect(link).toMatch(/#mapa=1\.r\.[0-9a-f]{16}\./);

    const download = page.waitForEvent('download');
    await page.getByTestId('share-image-btn').click();
    expect((await download).suggestedFilename()).toBe('mapa-mysli.png');
  });

  test('po první návštěvě se otevře i bez připojení', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await document.fonts.ready;
    });
    await page.waitForLoadState('networkidle');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('start-quick-btn')).toBeVisible();
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('archetype-name')).toBeVisible();
    await context.setOffline(false);
  });
});
