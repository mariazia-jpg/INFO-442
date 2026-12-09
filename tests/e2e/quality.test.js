// Checks for the non-functional requirements that can be automated.
// NF-P1–P5, NF-A1, NF-A3, NF-A7, NF-A8 and NF-A9 still need the named tools
// (PageSpeed Insights, Lighthouse, WebAIM, VoiceOver/NVDA, real browsers, W3C validator).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { photo } from './fixtures.js';
import { choosePhoto, expectPath, expectUrl, reachPreferences, setup, signUp, signUpAndOnboard } from './helpers.js';

const ctx = setup();

/** Visits every page type and calls `check(page, label)` on each. */
async function visitAllPages(page, check) {
  await page.go('/');
  await check(page, 'home');
  await page.go('/login');
  await check(page, 'login');
  await page.go('/missing-page');
  await check(page, '404');
  await signUp(page);
  await check(page, 'signup → question 1');
  await page.go('/questions/4');
  await check(page, 'question 4');
  await page.go('/profile-complete');
  await check(page, 'profile complete');
  await page.go('/upload');
  await check(page, 'upload');
  await choosePhoto(page, photo('tshirt'));
  await check(page, 'upload preview');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expectPath(page, '/identify');
  await check(page, 'recognition');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expectPath(page, '/preferences');
  await check(page, 'preferences');
  await page.go('/questions/4?edit=1');
  await page.getByLabel('Advanced', { exact: true }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Scissors', { exact: true }).check();
  await page.getByLabel('Sewing Machine', { exact: true }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await expectPath(page, '/preferences');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.project-card').first().waitFor();
  await check(page, 'recommendations');
  await page.locator('.project-card a').first().click();
  await expectUrl(page, /\/ideas\/.+/);
  await page.locator('.hero-image').waitFor();
  await check(page, 'tutorial details');
}

describe('Responsive layout (NF-A6)', () => {
  for (const width of [360, 768, 1440]) {
    it(`no horizontal scrolling at ${width}px`, async () => {
      const page = await ctx.newPage({ viewport: { width, height: 900 } });
      await visitAllPages(page, async (p, label) => {
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 0, `${label} overflows by ${overflow}px at ${width}px`);
      });
    });
  }
});

/** How many rows and columns the matching elements are laid out in. */
async function gridShape(locator) {
  const boxes = await locator.evaluateAll((elements) => {
    return elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { top: Math.round(box.top), left: Math.round(box.left) };
    });
  });
  return {
    rows: new Set(boxes.map((box) => {
      return box.top;
    })).size,
    columns: new Set(boxes.map((box) => {
      return box.left;
    })).size,
  };
}

async function widthOf(locator) {
  const box = await locator.boundingBox();
  return box.width;
}

async function toIdeasAt(page) {
  await reachPreferences(page, { answers: { 4: ['Advanced'], 5: ['Scissors', 'Sewing Machine'] } });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expectPath(page, '/ideas');
  await page.locator('.project-card').first().waitFor();
}

describe('Laptop and tablet layout (#46 / NF-A6)', () => {
  it('#46 at 1440px the navigation bar is wide and Home stacks the steps', async () => {
    const page = await ctx.newPage({ viewport: { width: 1440, height: 900 } });
    await page.go('/');
    const heroPhoto = page.locator('.home-hero-photo');
    await heroPhoto.evaluate((image) => image.decode());
    const photoBox = await heroPhoto.boundingBox();
    assert.equal(photoBox.x, 0);
    assert.equal(photoBox.width, 1440, 'the Home photo should fill the viewport width');
    const headingBox = await page.getByRole('heading', { level: 1 }).boundingBox();
    assert.ok(photoBox.y <= headingBox.y && headingBox.y + headingBox.height <= photoBox.y + photoBox.height);
    assert.ok(await widthOf(page.locator('.navbar-inner')) >= 1000, 'navigation bar should not be a phone-width column');
    assert.deepEqual(await gridShape(page.locator('.steps li')), { rows: 3, columns: 1 });
    const getStarted = await page.getByRole('button', { name: 'Get Started' }).boundingBox();
    const steps = await page.getByRole('region', { name: 'How it works' }).boundingBox();
    assert.ok(getStarted.y + getStarted.height < steps.y, 'Get Started should sit under the intro');
  });

  it('#46 at 1440px project cards form a grid of three columns', async () => {
    const page = await ctx.newPage({ viewport: { width: 1440, height: 900 } });
    await toIdeasAt(page);
    const shape = await gridShape(page.locator('.project-card'));
    assert.equal(shape.columns, 3);
    assert.ok(await widthOf(page.locator('main')) >= 1000);
  });

  it('#46 at 768px project cards form two columns', async () => {
    const page = await ctx.newPage({ viewport: { width: 768, height: 900 } });
    await toIdeasAt(page);
    assert.equal((await gridShape(page.locator('.project-card'))).columns, 2);
  });

  it('#46 forms keep a readable width on a laptop', async () => {
    const page = await ctx.newPage({ viewport: { width: 1440, height: 900 } });
    await page.go('/login');
    assert.ok(await widthOf(page.locator('main')) <= 600, 'Log In should stay a narrow column');
  });

  it('#46 phones keep the single-column layout', async () => {
    const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
    await page.go('/');
    assert.equal((await gridShape(page.locator('.steps li'))).columns, 1);
    const heroPhoto = page.locator('.home-hero-photo');
    await heroPhoto.evaluate((image) => image.decode());
    assert.equal(await widthOf(heroPhoto), 360);
    assert.equal(await page.locator('.home-intro .action-bar').evaluate((bar) => getComputedStyle(bar).position), 'fixed');
    await toIdeasAt(page);
    assert.equal((await gridShape(page.locator('.project-card'))).columns, 1);
  });
});

it('fits paired photos and a single recommendation on phone and laptop screens', async () => {
  const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
  await signUpAndOnboard(page, {
    3: ['Tops'],
    4: ['Intermediate'],
    5: ['Scissors', 'Sewing Machine'],
  });
  await choosePhoto(page, photo('hoodie'));
  await page.locator('#second-photo-input').setInputFiles(photo('flannel'));
  const firstPhoto = page.getByRole('img', { name: 'Preview of your clothing photo', exact: true });
  const secondPhoto = page.getByRole('img', { name: 'Preview of your second clothing photo', exact: true });
  await secondPhoto.waitFor();

  const phoneFirst = await firstPhoto.boundingBox();
  const phoneSecond = await secondPhoto.boundingBox();
  assert.equal(phoneFirst.width, phoneSecond.width);
  assert.equal(phoneFirst.height, phoneSecond.height);
  assert.ok(phoneSecond.y > phoneFirst.y + phoneFirst.height);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);

  await page.setViewportSize({ width: 1440, height: 900 });
  const laptopFirst = await firstPhoto.boundingBox();
  const laptopSecond = await secondPhoto.boundingBox();
  assert.equal(laptopFirst.width, laptopSecond.width);
  assert.equal(laptopFirst.height, laptopSecond.height);
  assert.equal(laptopFirst.y, laptopSecond.y);
  assert.ok(laptopSecond.x > laptopFirst.x + laptopFirst.width);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expectPath(page, '/identify');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expectPath(page, '/preferences');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expectPath(page, '/ideas');
  await page.getByRole('heading', { name: 'Flannel Hoodie', exact: true }).waitFor();

  const card = page.locator('.project-card');
  const panels = card.locator('.project-card-media, .project-card-body');
  assert.equal(await card.count(), 1);
  assert.ok(await widthOf(card) >= 600, 'a single result should get a wider card');
  assert.deepEqual(await gridShape(panels), { rows: 1, columns: 2 });
  await page.setViewportSize({ width: 360, height: 800 });
  assert.deepEqual(await gridShape(panels), { rows: 2, columns: 1 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
});

describe('Text alternatives (NF-A4)', () => {
  it('every image has alt text', async () => {
    const page = await ctx.newPage();
    await visitAllPages(page, async (p, label) => {
      const missing = await p.$$eval('img', (imgs) => imgs.filter((img) => !img.hasAttribute('alt') || !img.alt.trim()).map((img) => img.src));
      assert.deepEqual(missing, [], `images without alt on ${label}`);
    });
  });
});

describe('Target size (NF-A10)', () => {
  it('every visible control is at least 24 × 24 px', async () => {
    const page = await ctx.newPage();
    await visitAllPages(page, async (p, label) => {
      const small = await p.$$eval('a, button, input:not([type="file"]), label.option, [role="button"]', (els) =>
        els
          .filter((el) => {
            const style = getComputedStyle(el);
            if (style.visibility === 'hidden' || style.display === 'none') return false;
            if (el.classList.contains('skip-link') || el.closest('.visually-hidden')) return false;
            if (el.matches('.option input')) return false; // the whole option card is the target
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24);
          })
          .map((el) => `${el.tagName} "${el.textContent.trim().slice(0, 30)}"`),
      );
      assert.deepEqual(small, [], `small targets on ${label}`);
    });
  });
});

describe('Keyboard access (NF-A2)', () => {
  it('the upload → recommendations flow works with only the keyboard', async () => {
    const page = await ctx.newPage();
    await signUpAndOnboard(page);
    // Focus lands on the hidden file input inside the upload area.
    await page.keyboard.press('Tab');
    let focused = await page.evaluate(() => document.activeElement?.id);
    for (let i = 0; i < 10 && focused !== 'photo-input'; i++) {
      await page.keyboard.press('Tab');
      focused = await page.evaluate(() => document.activeElement?.id);
    }
    assert.equal(focused, 'photo-input', 'upload control reachable by Tab');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Space')]);
    await chooser.setFiles(photo('tshirt'));

    const pressOn = async (name) => {
      const button = page.getByRole('button', { name });
      await button.waitFor();
      await button.focus();
      await page.keyboard.press('Enter');
    };
    await pressOn('Continue');
    await expectPath(page, '/identify');
    // Radio group: arrow keys change the choice.
    await page.getByLabel('T-shirt', { exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getByLabel('Top', { exact: true }).isChecked(), true);
    await pressOn('Confirm');
    await expectPath(page, '/preferences');
    await pressOn('Continue');
    await expectPath(page, '/ideas');
  });

  it('focus moves to the new page heading after navigation', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    // Focus moves in an effect that runs just after the new page is drawn.
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1', null, { timeout: 3000 });
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Confirm your preferences');
  });
});

describe('Robustness', () => {
  it('no uncaught errors across every page', async () => {
    const page = await ctx.newPage();
    await visitAllPages(page, async () => {});
    assert.deepEqual(page.errors.map(String), []);
  });
});
