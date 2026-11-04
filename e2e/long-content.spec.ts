// Long text never escapes the window: every component in the gallery's "Long content"
// section gets a 2,000-line transcript and a long unbroken URL (src/dev/LongContent.tsx).
import { expect, test, type Locator, type Page } from '@playwright/test';

const DIALOGS = ['body', 'form', 'confirm', 'pasted'] as const;

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/ui#long');
  await expect(page.locator('[data-long]').first()).toBeVisible();
});

/** The page itself never scrolls; the app's panes do. */
async function expectWindowFits(page: Page) {
  const doc = await page.evaluate(() => {
    const el = document.scrollingElement!;
    return { w: el.scrollWidth, h: el.scrollHeight, vw: innerWidth, vh: innerHeight };
  });
  expect(doc.w, 'page scrolls sideways').toBeLessThanOrEqual(doc.vw);
  expect(doc.h, 'page is taller than the window').toBeLessThanOrEqual(doc.vh);
}

/**
 * Content cut off with no way to reach it: an element whose content is bigger than its box on
 * an axis with `overflow: hidden/clip`, unless it's deliberately truncated (ellipsis, line
 * clamp) or collapsed behind "Show more". Returns a description of each offender.
 */
async function unreachableContent(root: Locator): Promise<string[]> {
  return root.evaluate((el) => {
    const bad: string[] = [];
    for (const node of [el, ...el.querySelectorAll<HTMLElement>('*')]) {
      if (!(node instanceof HTMLElement) || node.closest('[data-collapsed]')) continue;
      if (['INPUT', 'SVG', 'svg'].includes(node.tagName) || node.offsetWidth <= 1) continue;
      const s = getComputedStyle(node);
      const truncated =
        s.textOverflow === 'ellipsis' ||
        (Boolean(s.webkitLineClamp) && s.webkitLineClamp !== 'none');
      if (truncated) continue;
      const hides = (o: string) => o === 'hidden' || o === 'clip';
      const label = `<${node.tagName.toLowerCase()} class="${String(node.className).slice(0, 80)}">`;
      if (hides(s.overflowX) && node.scrollWidth > node.clientWidth + 1)
        bad.push(`${label} hides ${node.scrollWidth - node.clientWidth}px sideways`);
      if (hides(s.overflowY) && node.scrollHeight > node.clientHeight + 1)
        bad.push(`${label} hides ${node.scrollHeight - node.clientHeight}px below`);
    }
    return bad;
  });
}

/** A scroll container that has more than fits, and really scrolls. */
async function expectScrollable(area: Locator) {
  const r = await area.evaluate((el) => {
    const s = getComputedStyle(el);
    el.scrollTop = el.scrollHeight;
    return {
      overflowY: s.overflowY,
      more: el.scrollHeight > el.clientHeight + 1,
      scrolled: el.scrollTop > 0,
    };
  });
  expect(['auto', 'scroll'], 'overflow-y').toContain(r.overflowY);
  expect(r.more, 'has more content than fits').toBe(true);
  expect(r.scrolled, 'scrolls').toBe(true);
}

async function expectInWindow(page: Page, el: Locator, what: string) {
  const box = (await el.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.y, `${what} top`).toBeGreaterThanOrEqual(0);
  expect(box.x, `${what} left`).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, `${what} bottom`).toBeLessThanOrEqual(vp.height);
  expect(box.x + box.width, `${what} right`).toBeLessThanOrEqual(vp.width);
  return box;
}

test('nothing in the long-content section widens the page or hides text', async ({ page }) => {
  await expectWindowFits(page);
  const specimens = page.locator('[data-long]');
  const vw = page.viewportSize()!.width;
  for (const s of await specimens.all()) {
    const name = await s.getAttribute('data-long');
    await s.scrollIntoViewIfNeeded();
    const box = (await s.boundingBox())!;
    expect(box.x + box.width, `${name} right edge`).toBeLessThanOrEqual(vw);
    const sticksOut = await s.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sticksOut, `${name}: something inside is wider than the column`).toBeLessThanOrEqual(1);
    expect(await unreachableContent(s), `${name}: cut-off content`).toEqual([]);
  }
  await expectWindowFits(page);
});

test('long text areas scroll inside a capped height', async ({ page }) => {
  const areas = page.locator('[data-long] [data-long-scroll]');
  expect(await areas.count()).toBeGreaterThan(0);
  for (const a of await areas.all()) {
    await a.scrollIntoViewIfNeeded();
    const h = (await a.boundingBox())!.height;
    expect(h, 'capped well below the window').toBeLessThan(page.viewportSize()!.height * 0.5);
    await expectScrollable(a);
  }
});

test('long messages, quotes and notes collapse behind "Show more"', async ({ page }) => {
  const blocks = page.locator('[data-long-collapse]');
  expect(await blocks.count()).toBe(3);
  for (const b of await blocks.all()) {
    await b.scrollIntoViewIfNeeded();
    const collapsed = b.locator('[data-collapsed]').first();
    await expect(collapsed).toBeAttached();
    const before = (await collapsed.boundingBox())!.height;
    expect(before).toBeLessThan(page.viewportSize()!.height * 0.6);
    const toggle = b.getByRole('button', { name: 'Show more' }).first();
    await toggle.click();
    await expect(b.getByRole('button', { name: 'Show less' }).first()).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await b.getByRole('button', { name: 'Show less' }).first().click();
  }
  await expectWindowFits(page);
});

for (const name of DIALOGS) {
  test(`dialog "${name}" fits the window; header and footer stay, body scrolls`, async ({
    page,
  }) => {
    const trigger = page.locator(`[data-long-dialog="${name}"]`);
    await trigger.scrollIntoViewIfNeeded();
    await (name === 'pasted' ? trigger.getByRole('button').first() : trigger).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // Let the zoom-in animation finish before measuring.
    await expect(dialog).not.toHaveAttribute('data-state', 'closed');
    await page.waitForTimeout(300);

    const vh = page.viewportSize()!.height;
    const box = await expectInWindow(page, dialog, 'dialog');
    expect(box.height, 'at most 80% of the window').toBeLessThanOrEqual(vh * 0.8 + 1);

    const body = dialog.locator('[data-slot=dialog-body]');
    await expectScrollable(body);
    // After scrolling to the end, the header and footer are still on screen.
    await expectInWindow(page, dialog.locator('[data-slot=dialog-header]'), 'header');
    const footer = dialog.locator('[data-slot=dialog-footer]');
    if (await footer.count()) await expectInWindow(page, footer, 'footer');
    expect(await unreachableContent(dialog), 'cut-off content in the dialog').toEqual([]);
    await expectWindowFits(page);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
}

test('a long error toast stays on screen and scrolls', async ({ page }) => {
  const button = page.locator('[data-long-toast]');
  await button.scrollIntoViewIfNeeded();
  await button.click();
  const t = page.locator('[data-sonner-toast]').first();
  await expect(t).toBeVisible();
  await page.waitForTimeout(500);
  await expectInWindow(page, t, 'toast');
  await expectScrollable(t.locator('[data-content]'));
});
