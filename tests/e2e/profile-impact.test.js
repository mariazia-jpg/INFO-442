// Mark as done on Tutorial Details and total impact on the Profile (#61).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSWORD, expectPath, expectUrl, heading, reachPreferences, setup, signUp, textOf,
} from './helpers.js';

const ctx = setup();

const summary = (page) => page.getByRole('region', { name: 'Your impact' });
const markDone = (page) => page.getByRole('button', { name: 'Mark as done' });
const markNotDone = (page) => page.getByRole('button', { name: 'Mark as not done' });

/** From a fresh page: an account whose matches include T-shirt projects, on the Ideas page. */
async function toTshirtIdeas(page) {
  const account = await reachPreferences(page, { name: 'tshirt', answers: { 4: ['Advanced'], 5: ['Scissors', 'Sewing Machine'] } });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expectPath(page, '/ideas');
  await page.locator('.project-card').first().waitFor();
  return account;
}

/** Opens the n-th project card's details and returns its title. */
async function openProject(page, index) {
  await page.go('/ideas');
  await page.locator('.project-card').nth(index).waitFor();
  await page.locator('.project-card').nth(index).getByRole('link').click();
  await expectUrl(page, /\/ideas\/.+/);
  return textOf(heading(page));
}

async function openProfile(page) {
  await page.go('/profile');
  await summary(page).waitFor();
}

describe('Mark as done (#61)', () => {
  it('#61 Mark as done saves the project, and can be undone', async () => {
    const page = await ctx.newPage();
    await toTshirtIdeas(page);
    await openProject(page, 0);
    await markDone(page).click();
    const status = page.locator('.mark-done-status');
    assert.equal(await status.getAttribute('aria-live'), 'polite');
    assert.match(await textOf(status), /You finished this project/);
    assert.ok(await markNotDone(page).isVisible());
    // Still done after a refresh.
    await page.reload();
    await markNotDone(page).waitFor();
    await markNotDone(page).click();
    assert.ok(await markDone(page).isVisible());
    await page.reload();
    await markDone(page).waitFor();
  });
});

describe('Profile impact (#61)', () => {
  it('#61 with nothing completed, Profile shows an empty state with a link to start upcycling', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await openProfile(page);
    assert.match(await textOf(summary(page)), /haven.t marked any projects as done yet/);
    await summary(page).getByRole('link', { name: 'Start upcycling' }).click();
    await expectPath(page, '/upload');
  });

  it('#61 Profile shows the number of completed projects and their total estimated impact', async () => {
    const page = await ctx.newPage();
    await toTshirtIdeas(page);
    const first = await openProject(page, 0);
    await markDone(page).click();
    const second = await openProject(page, 1);
    await markDone(page).click();
    await openProfile(page);
    const text = await textOf(summary(page));
    // Two T-shirt projects: 2 × 2,180 L, 2 × 5.2 kg, 2 × 0.2 kg.
    assert.match(text, /completed 2 projects/);
    assert.match(text, /estimated/);
    assert.match(text, /Water 4,360 litres/);
    assert.match(text, /CO₂ emissions 10\.4 kg/);
    assert.match(text, /Textile waste kept out of landfill 0\.4 kg/);
    const links = await summary(page).locator('.completed-list a').allInnerTexts();
    assert.deepEqual(links, [first, second]);
    // Each completed project links back to its details.
    await summary(page).getByRole('link', { name: first }).click();
    await expectUrl(page, /\/ideas\/.+/);
    assert.equal(await textOf(heading(page)), first);
  });

  it('#61 completed projects are kept per account, after logging out and back in', async () => {
    const page = await ctx.newPage();
    const { email } = await toTshirtIdeas(page);
    await openProject(page, 0);
    await markDone(page).click();

    await page.getByRole('button', { name: /menu/i }).click();
    await page.getByRole('button', { name: 'Log Out' }).click();
    await expectPath(page, '/');

    // A different account starts with nothing completed.
    await signUp(page);
    await openProfile(page);
    assert.match(await textOf(summary(page)), /haven.t marked any projects as done yet/);
    await page.getByRole('button', { name: /menu/i }).click();
    await page.getByRole('button', { name: 'Log Out' }).click();
    await expectPath(page, '/');

    await page.go('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL((url) => {
      return url.pathname !== '/login';
    });
    await openProfile(page);
    assert.match(await textOf(summary(page)), /completed 1 project\b/);
  });

  for (const width of [360, 768, 1440]) {
    it(`#61 the Profile impact summary is readable at ${width}px`, async () => {
      const page = await ctx.newPage({ viewport: { width, height: 900 } });
      await toTshirtIdeas(page);
      await openProject(page, 0);
      await markDone(page).click();
      await openProfile(page);
      const box = await summary(page).boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width, 'summary fits the screen');
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - window.innerWidth;
      });
      assert.ok(overflow <= 0, `page overflows by ${overflow}px`);
    });
  }
});
