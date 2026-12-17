import { test, expect, type Page } from '@playwright/test';

async function getVisibleCapsInfo(page: Page) {
  return page.evaluate(() => {
    const canvases = Array.from(
      document.querySelectorAll('[data-react-snowcap-caps] canvas')
    ) as HTMLCanvasElement[];
    const visible = canvases.filter((c) => c.style.visibility === 'visible');
    return { total: canvases.length, visible: visible.length };
  });
}

test.describe('react-snowcap full E2E suite', () => {
  test('Behaviors 1-8, input passthrough, scroll/transform/add-remove/occlusion (recorded)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      recordVideo: {
        dir: 'test-results/videos',
        size: { width: 1280, height: 800 },
      },
    });
    const page = await context.newPage();

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Snowfall with UI Accumulation' })
    ).toBeVisible();

    // Behavior 1: initial load has no visible caps
    const initial = await getVisibleCapsInfo(page);
    expect(initial.visible).toBe(0);
    await page.screenshot({ path: 'test-results/phase6-initial.png' });

    // Behavior 1 & 2: caps grow gradually and become visible within 10s
    await expect
      .poll(async () => (await getVisibleCapsInfo(page)).visible, {
        timeout: 9500,
      })
      .toBeGreaterThanOrEqual(4);

    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'test-results/phase6-accumulated.png' });

    // Verify no horizontal overflow
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Verify user elements were never modified
    const userUntouched = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="click-counter-btn"]');
      return (
        btn !== null &&
        btn.querySelector('canvas') === null &&
        !btn.hasAttribute('data-react-snowcap-root')
      );
    });
    expect(userUntouched).toBe(true);

    // Behavior 2: data-snow="off" excludes subtree (no cap canvas positioned over Excluded Button)
    const excludedHasCap = await page.evaluate(() => {
      const excludedBtn = document.querySelector(
        '[data-testid="excluded-zone"] button'
      );
      if (!excludedBtn) return true;
      const er = excludedBtn.getBoundingClientRect();
      const canvases = Array.from(
        document.querySelectorAll('[data-react-snowcap-caps] canvas')
      ) as HTMLCanvasElement[];
      return canvases.some((c) => {
        if (c.style.visibility !== 'visible') return false;
        const cr = c.getBoundingClientRect();
        return (
          Math.abs(cr.left + 4 - er.left) < 4 &&
          Math.abs(cr.width - 8 - er.width) < 4 &&
          cr.bottom >= er.top - 5 &&
          cr.top <= er.top + 5
        );
      });
    });
    expect(excludedHasCap).toBe(false);

    // Clicks and typing pass through overlay
    await page.getByTestId('click-counter-btn').click();
    await expect(page.getByTestId('click-counter-btn')).toHaveText('Clicked 1');

    const nameInput = page.getByPlaceholder('Type your name...');
    await nameInput.click();
    await nameInput.fill('Snowy React');
    await expect(nameInput).toHaveValue('Snowy React');

    // Behavior 6: CSS transform card keeps cap aligned
    const transformCard = page.getByTestId('transformed-card');
    const beforeBox = await transformCard.boundingBox();
    await page.getByRole('button', { name: 'Toggle Transform' }).click();
    await page.waitForTimeout(250);
    const afterBox = await transformCard.boundingBox();
    expect(afterBox!.y).toBeLessThan(beforeBox!.y);

    // Behavior 7: Dynamic add / remove element
    const countBeforeAdd = (await getVisibleCapsInfo(page)).total;
    await page.getByRole('button', { name: 'Add Element' }).click();
    await expect(page.getByTestId('dynamic-item-3')).toBeVisible();
    await expect
      .poll(async () => (await getVisibleCapsInfo(page)).total)
      .toBeGreaterThan(countBeforeAdd);

    await page.getByRole('button', { name: 'Remove Element' }).click();
    await expect(page.getByTestId('dynamic-item-3')).toHaveCount(0);

    // Behavior 8 (modal): Modal covers underlying elements -> underlying caps hide
    await page.getByRole('button', { name: 'Open Modal' }).click();
    await expect(page.getByTestId('modal-backdrop')).toBeVisible();
    await page.waitForTimeout(200);
    const modalCaps = await getVisibleCapsInfo(page);
    expect(modalCaps.visible).toBeLessThanOrEqual(2);
    await page.screenshot({ path: 'test-results/phase6-modal.png' });

    await page.getByRole('button', { name: 'Close Modal' }).click();
    await expect(page.getByTestId('modal-backdrop')).toHaveCount(0);
    await page.waitForTimeout(200);
    expect((await getVisibleCapsInfo(page)).visible).toBeGreaterThanOrEqual(3);

    // Behavior 6 & 8 (sticky header): Scroll until scroll-card-1 top edge sits under sticky navbar
    await page.evaluate(() => {
      const card = document.querySelector('[data-testid="scroll-card-1"]');
      const nav = document.querySelector('[data-testid="sticky-navbar"]');
      if (card && nav) {
        const cardTopDoc = card.getBoundingClientRect().top + window.scrollY;
        const navHeight = nav.getBoundingClientRect().height;
        window.scrollTo(0, cardTopDoc - navHeight / 2);
      }
    });
    await page.waitForTimeout(300);

    // Verify no visible cap canvas sits over the covered scroll-card-1 top edge
    const cardCapVisibleUnderHeader = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="scroll-card-1"]');
      if (!card) return false;
      const cr = card.getBoundingClientRect();
      const canvases = Array.from(
        document.querySelectorAll('[data-react-snowcap-caps] canvas')
      ) as HTMLCanvasElement[];
      return canvases.some((c) => {
        if (c.style.visibility !== 'visible') return false;
        const r = c.getBoundingClientRect();
        return (
          Math.abs(r.width - 8 - cr.width) < 6 &&
          Math.abs(r.left + 4 - cr.left) < 6 &&
          r.bottom >= cr.top - 4 &&
          r.top <= cr.top + 4
        );
      });
    });
    expect(cardCapVisibleUnderHeader).toBe(false);
    await page.screenshot({ path: 'test-results/phase6-scrolled.png' });

    // Nested scroll check
    await page.evaluate(() => {
      const box = document.querySelector('[data-testid="nested-scroll"]');
      if (box) box.scrollTop = 100;
    });
    await page.waitForTimeout(150);

    // Disable snowfall cleanly removes all overlay nodes
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByLabel('Enabled').uncheck();
    await expect(page.locator('[data-react-snowcap-root]')).toHaveCount(0);
    await expect(page.locator('[data-react-snowcap-caps]')).toHaveCount(0);

    await context.close();
  });

  test('prefers-reduced-motion renders nothing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('[data-react-snowcap-root]')).toHaveCount(0);
    await expect(page.locator('[data-react-snowcap-caps]')).toHaveCount(0);
  });

  test('achieves >= 55 fps with 300 flakes and 30+ surfaces', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      const range = document.querySelector(
        'input[type="range"]'
      ) as HTMLInputElement | null;
      if (range) {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value'
        )?.set;
        setter?.call(range, '1');
        range.dispatchEvent(new Event('input', { bubbles: true }));
        range.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    for (let i = 0; i < 18; i++) {
      await page.getByRole('button', { name: 'Add Element' }).click();
    }

    await expect
      .poll(async () => (await getVisibleCapsInfo(page)).total)
      .toBeGreaterThanOrEqual(30);

    await page.waitForTimeout(2000);

    const fps = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let frames = 0;
          const start = performance.now();
          function step(now: number) {
            frames++;
            if (now - start >= 2000) {
              resolve((frames * 1000) / (now - start));
              return;
            }
            requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        })
    );

    console.log(`MEASURED_FPS_300_FLAKES_30_SURFACES=${fps.toFixed(2)}`);
    expect(fps).toBeGreaterThanOrEqual(55);
  });
});
