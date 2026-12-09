// Preferences (P1–P9), Recommendations (R1–R18), Tutorial Details (T1–T12).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projectsWithTools } from '../../src/lib/projectData.js';
import { photo } from './fixtures.js';
import { choosePhoto, expectPath, expectUrl, heading, reachPreferences, setup, signUpAndOnboard, textOf, uploadAndIdentify } from './helpers.js';

const ctx = setup();
const PROJECTS = projectsWithTools(JSON.parse(readFileSync(new URL('../../public/data/projects.json', import.meta.url))));
const RANK = { Beginner: 0, Intermediate: 1, Advanced: 2 };

const continueButton = (page) => page.getByRole('button', { name: 'Continue' });
const cards = (page) => page.locator('.project-card');
const cardTitles = async (page) => {
  await page.locator('.project-card, .empty-state').first().waitFor();
  return page.locator('.project-card h2').allInnerTexts();
};

async function toIdeas(page, options) {
  await reachPreferences(page, options);
  await continueButton(page).click();
  await expectPath(page, '/ideas');
}

function expectedTitles(type, level, tools) {
  return PROJECTS.filter(
    (p) => !p.needsCompanionGarment && p.clothingType === type
      && RANK[p.difficulty] <= RANK[level] && p.requiredTools.every((t) => tools.includes(t)),
  ).map((p) => p.title);
}

/** Edit opens Question 1; skip what to make and size to reach the experience question. */
async function skipToExperience(page) {
  for (const step of [2, 3]) {
    await page.getByRole('link', { name: 'Skip', exact: true }).click();
    await expectUrl(page, new RegExp(`/questions/${step}\\?edit=1$`));
  }
}

async function setStoredPreferences(page, value) {
  await page.evaluate((raw) => {
    const { userId } = JSON.parse(localStorage.getItem('rewear:session'));
    localStorage.setItem(`rewear:preferences:${userId}`, raw);
  }, value);
}

describe('Preferences page', () => {
  it('P1–P4 / P7 shows the saved level and tools with Edit; Continue shows Recommendations', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page, { answers: { 3: ['Intermediate'], 4: ['Scissors', 'Sewing Machine'] } });
    assert.equal(await textOf(page.locator('.prefs-summary')), 'Intermediate · Scissors, Sewing Machine');
    assert.match(await textOf(page.locator('.prefs-card')), /Experience\s*Intermediate/);
    assert.match(await textOf(page.locator('.prefs-card')), /Tools\s*Scissors, Sewing Machine/);
    assert.ok(await page.getByRole('button', { name: 'Edit' }).isVisible());
    assert.equal(await continueButton(page).isEnabled(), true);
    await continueButton(page).click();
    await expectPath(page, '/ideas');
  });

  it('#51 shows what to make and size, and says Not set when they were skipped', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page, { answers: { 1: ['Tote bag', 'Scrunchie'], 2: ['L'] } });
    assert.match(await textOf(page.locator('.prefs-card')), /Making\s*Tote bag, Scrunchie/);
    assert.match(await textOf(page.locator('.prefs-card')), /Size\s*L/);

    const skipped = await ctx.newPage();
    await reachPreferences(skipped, { answers: { 1: null, 2: null } });
    assert.match(await textOf(skipped.locator('.prefs-card')), /Making\s*Not set/);
    assert.match(await textOf(skipped.locator('.prefs-card')), /Size\s*Not set/);
  });

  it('P5 missing level or tools: asks the user to add them and disables Continue', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page, { answers: { 3: null, 4: null } });
    assert.match(await textOf(page.locator('.prefs-card')), /Add your experience level and the tools/);
    assert.equal(await continueButton(page).isDisabled(), true);
  });

  it('P8 / P9 preferences that cannot be loaded show an error and disable Continue', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await setStoredPreferences(page, '{not valid json');
    await page.reload();
    assert.match(await textOf(page.getByRole('alert')), /couldn.t load your saved preferences/i);
    assert.equal(await page.locator('.prefs-card').count(), 0);
    assert.equal(await continueButton(page).isDisabled(), true);
    // Edit is the way out (P6).
    await page.getByRole('button', { name: 'Edit' }).click();
    await expectUrl(page, /\/questions\/1\?edit=1$/);
  });

  it('keeps its selections after a refresh', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page, { answers: { 3: ['Advanced'], 4: ['Needle and Thread'] } });
    await page.reload();
    assert.equal(await textOf(page.locator('.prefs-summary')), 'Advanced · Needle and Thread');
  });
});

describe('Recommendations page', () => {
  it('R1–R3 heading names the type; preferences bar has an Edit link to Preferences', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'pants', answers: { 3: ['Advanced'], 4: ['Scissors', 'Sewing Machine'] } });
    assert.equal(await textOf(heading(page)), 'Ideas for your pants');
    assert.match(await textOf(page.locator('.prefs-bar')), /Advanced · Scissors, Sewing Machine/);
    await page.locator('.prefs-bar').getByRole('link', { name: /Edit/ }).click();
    await expectPath(page, '/preferences');
  });

  for (const [type, level, tools] of [
    ['T-shirt', 'Beginner', ['Scissors']],
    ['T-shirt', 'Advanced', ['Scissors', 'Needle and Thread', 'Sewing Machine']],
    ['Pants', 'Intermediate', ['Scissors', 'Sewing Machine']],
    ['Top', 'Intermediate', ['Scissors', 'Needle and Thread']],
    ['Skirt', 'Advanced', ['Scissors', 'Sewing Machine']],
  ]) {
    it(`R4–R6 ${type}, ${level}, ${tools.join(' + ')}: shows exactly the matching projects`, async () => {
      const page = await ctx.newPage();
      const name = { 'T-shirt': 'tshirt', Top: 'top', Pants: 'pants', Skirt: 'skirt' }[type];
      await toIdeas(page, { name, answers: { 3: [level], 4: tools } });
      const titles = await cardTitles(page);
      assert.deepEqual([...titles].sort(), expectedTitles(type, level, tools).sort());
      assert.ok(titles.length > 0, 'combination chosen to have results');
      const levels = await page.locator('.project-card .tags li:first-child').allInnerTexts();
      const ranks = levels.map((l) => RANK[l]);
      assert.deepEqual(ranks, [...ranks].sort(), 'easiest first');
    });
  }

  it('R7–R13 each card shows image, title, description, difficulty, time, tools and View Project', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt', answers: { 3: ['Advanced'], 4: ['Scissors', 'Needle and Thread', 'Sewing Machine'] } });
    await cards(page).first().waitFor();
    const count = await cards(page).count();
    assert.ok(count >= 3);
    for (let i = 0; i < count; i++) {
      const card = cards(page).nth(i);
      const img = card.locator('img');
      assert.ok((await img.getAttribute('alt')).length > 0);
      await img.scrollIntoViewIfNeeded(); // images below the fold load lazily
      await img.evaluate((el) => (el.complete ? null : new Promise((done) => el.addEventListener('load', done, { once: true }))));
      assert.ok(await img.evaluate((el) => el.naturalWidth > 0), `image ${i} loaded`);
      assert.ok((await card.locator('h2').innerText()).length > 0);
      assert.ok((await card.locator('p').first().innerText()).length > 0);
      const tags = await card.locator('.tags li').allInnerTexts();
      assert.ok(['Beginner', 'Intermediate', 'Advanced'].includes(tags[0]));
      assert.match(tags[1], /\d+(\.\d+)? (min|hr)/);
      assert.match(await card.locator('.tools').innerText(), /Tools: /);
      assert.ok(await card.getByRole('link', { name: /View Project/ }).isVisible());
    }
  });

  it('R14 View Project shows that project’s Tutorial Details', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt' });
    const title = await cards(page).first().locator('h2').innerText();
    await cards(page).first().getByRole('link', { name: /View Project/ }).click();
    await expectUrl(page, /\/ideas\/.+/);
    assert.equal(await textOf(heading(page)), title);
  });

  it('R15–R17 no matches: message and Change Preferences, which shows Preferences', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'skirt', answers: { 3: ['Advanced'], 4: ['Sewing Machine'] } });
    await page.locator('.empty-state').waitFor();
    assert.equal(await cards(page).count(), 0);
    assert.match(await textOf(page.locator('.empty-state')), /No projects match your preferences/);
    await page.getByRole('button', { name: 'Change Preferences' }).click();
    await expectPath(page, '/preferences');
  });

  it('R18 project data that fails to load shows an error', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.route('**/data/projects.json', (route) => route.abort());
    await continueButton(page).click();
    await expectPath(page, '/ideas');
    assert.match(await textOf(page.getByRole('alert')), /couldn.t load project ideas/i);
    await page.unroute('**/data/projects.json');
    await page.getByRole('button', { name: 'Try again' }).click();
    await cards(page).first().waitFor();
  });

  it('shows the same projects after a refresh and after browser Back from a tutorial', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'pants', answers: { 3: ['Advanced'], 4: ['Scissors', 'Sewing Machine'] } });
    const before = await cardTitles(page);
    await page.reload();
    assert.deepEqual(await cardTitles(page), before);
    await cards(page).first().getByRole('link').click();
    await expectUrl(page, /\/ideas\/.+/);
    await page.goBack();
    await expectPath(page, '/ideas');
    assert.deepEqual(await cardTitles(page), before);
  });

  it('#51 the Question 1 answer changes which projects appear first', async () => {
    const answers = { 3: ['Advanced'], 4: ['Scissors', 'Needle and Thread', 'Sewing Machine'] };
    const plain = await ctx.newPage();
    await toIdeas(plain, { name: 'tshirt', answers });
    const usual = await cardTitles(plain);
    assert.equal(usual[0], 'Cropped Tie-Front Tee');

    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt', answers: { ...answers, 1: ['Skirt', 'Scrunchie'] } });
    const titles = await cardTitles(page);
    // Same projects, but the skirt and the scrunchie (easiest first) come before the rest.
    assert.deepEqual([...titles].sort(), [...usual].sort());
    assert.deepEqual(titles.slice(0, 2), ['Hand-Sewn Tee Scrunchie', 'T-Shirt Waistband Skirt']);
  });

  it('R22-style: changed preferences change the results', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt', answers: { 3: ['Beginner'], 4: ['Scissors'] } });
    const before = await cardTitles(page);
    await page.locator('.prefs-bar').getByRole('link', { name: /Edit/ }).click();
    await page.getByRole('button', { name: 'Edit' }).click();
    await skipToExperience(page);
    await page.getByLabel('Advanced', { exact: true }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Sewing Machine', { exact: true }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await expectPath(page, '/preferences');
    await continueButton(page).click();
    const after = await cardTitles(page);
    assert.ok(after.length > before.length);
    assert.deepEqual([...after].sort(), expectedTitles('T-shirt', 'Advanced', ['Scissors', 'Sewing Machine']).sort());
  });

  it('#43 / #51 puts what the user wants to make first while keeping the other compatible ideas', async () => {
    const page = await ctx.newPage();
    const tools = ['Scissors', 'Needle and Thread', 'Sewing Machine'];
    await toIdeas(page, { answers: { 1: ['Tote bag'], 3: ['Advanced'], 4: tools } });
    const titles = await cardTitles(page);
    assert.equal(titles[0], 'No-Sew T-Shirt Tote');
    assert.deepEqual([...titles].sort(), expectedTitles('T-shirt', 'Advanced', tools).sort());
  });

  it('#45 / #50 saves cleared tools and applies a suggested change at 360px', async () => {
    const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
    await toIdeas(page);
    await page.getByRole('link', { name: 'Edit preferences' }).click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expectPath(page, '/questions/1');
    for (let step = 2; step <= 4; step++) {
      await page.getByRole('link', { name: 'Skip', exact: true }).click();
      await expectPath(page, `/questions/${step}`);
    }
    await page.getByLabel('Scissors', { exact: true }).uncheck();
    await page.getByRole('button', { name: 'Next' }).click();
    await expectPath(page, '/preferences');
    assert.equal(await textOf(page.locator('.prefs-summary')), 'Beginner · No tools');
    await page.reload();
    assert.equal(await textOf(page.locator('.prefs-summary')), 'Beginner · No tools');
    await continueButton(page).click();
    await expectPath(page, '/ideas');

    const status = page.getByRole('status').filter({ hasText: /No projects match/ });
    await status.waitFor();
    assert.match(await textOf(status), /no tutorials for this item/i);
    const suggestion = page.getByRole('button', { name: /^Add Scissors to see \d+ projects?$/ });
    assert.ok(await suggestion.isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await suggestion.focus();
    await page.keyboard.press('Enter');
    await cards(page).first().waitFor();
    assert.equal(await heading(page).evaluate((el) => el === document.activeElement), true);
    const titles = await cardTitles(page);
    assert.deepEqual(titles.sort(), expectedTitles('T-shirt', 'Beginner', ['Scissors']).sort());
    assert.equal(await textOf(page.getByRole('status')), `${titles.length} projects found.`);
    await page.reload();
    assert.deepEqual((await cardTitles(page)).sort(), titles);
  });

  it('#50 suggests switching from Tote bag to Top for a hoodie at 360px', async () => {
    const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
    await toIdeas(page, { name: 'hoodie', answers: { 1: ['Tote bag'], 3: ['Beginner'], 4: ['Scissors'] } });
    const status = page.getByRole('status').filter({ hasText: /No projects match/ });
    assert.match(await textOf(status), /choose a suggested change/i);
    assert.equal(await cards(page).count(), 0);
    const suggestion = page.getByRole('button', { name: 'Choose Top to see 1 project' });
    await suggestion.press('Enter');
    await cards(page).first().waitFor();
    assert.deepEqual(await cardTitles(page), ['Sleeveless Warm-Up Hoodie']);
    assert.equal(await textOf(page.getByRole('status')), '1 project found.');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await page.reload();
    assert.deepEqual(await cardTitles(page), ['Sleeveless Warm-Up Hoodie']);
  });

  it('#40 Try another item shows an empty Upload page and forgets the old item', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'pants', answers: { 3: ['Advanced'], 4: ['Scissors', 'Sewing Machine'] } });
    await cards(page).first().waitFor();
    await page.getByRole('button', { name: 'Try another item' }).click();
    await expectPath(page, '/upload');
    assert.equal(await textOf(heading(page)), 'Add your clothing item');
    assert.equal(await page.locator('.preview').count(), 0);
    const stored = await page.evaluate(() => {
      return sessionStorage.getItem('rewear:upload');
    });
    assert.equal(stored, null);
    // The old item is gone, so the later steps send the user back to Upload.
    await page.go('/ideas');
    await expectPath(page, '/upload');
  });

  it('#40 Try another item is also offered when nothing matches', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'skirt', answers: { 3: ['Advanced'], 4: ['Sewing Machine'] } });
    await page.locator('.empty-state').waitFor();
    assert.ok(await page.getByRole('button', { name: 'Change Preferences' }).isVisible());
    await page.getByRole('button', { name: 'Try another item' }).click();
    await expectPath(page, '/upload');
  });
});

describe('Tutorial Details page', () => {
  it('matches both photos and shows the required Flannel Hoodie card fields and three design tutorials', async () => {
    const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
    await signUpAndOnboard(page, { 1: ['Top'], 3: ['Intermediate'], 4: ['Scissors', 'Needle and Thread', 'Sewing Machine'] });
    await uploadAndIdentify(page, 'hoodie');
    const garment = page.getByLabel('What kind of top did you upload?');
    const confirmAndContinue = async () => {
      await page.getByRole('button', { name: 'Confirm' }).click();
      await expectPath(page, '/preferences');
      await continueButton(page).click();
      await expectPath(page, '/ideas');
    };

    assert.equal(await garment.inputValue(), 'hoodie');
    await confirmAndContinue();
    assert.deepEqual(await cardTitles(page), ['Sleeveless Warm-Up Hoodie']);

    await page.go('/upload');
    await choosePhoto(page, photo('flannel'));
    await page.locator('#second-photo-input').setInputFiles(photo('hoodie'));
    await page.getByRole('img', { name: 'Preview of your second clothing photo' }).waitFor();
    await continueButton(page).click();
    await expectPath(page, '/identify');
    assert.equal(await garment.inputValue(), 'flannel');
    assert.equal(await page.getByLabel('Second garment type').inputValue(), 'hoodie');
    await confirmAndContinue();
    const flannelLink = page.getByRole('link', { name: /View Project\s*:\s*Flannel Hoodie/ });
    await flannelLink.waitFor();
    assert.deepEqual(await cardTitles(page), ['Flannel Hoodie']);
    const project = PROJECTS.find(({ id }) => id === 'flannel-hoodie');
    const card = cards(page).filter({ has: flannelLink });
    const cardImage = card.getByRole('img');
    await cardImage.scrollIntoViewIfNeeded();
    await cardImage.evaluate((img) => img.decode());
    assert.ok((await cardImage.getAttribute('alt')).includes(project.title));
    assert.ok(await card.getByText(project.description, { exact: true }).isVisible());
    assert.deepEqual(await card.locator('.tags li').allInnerTexts(), [project.difficulty, project.estimatedTime]);
    assert.equal(await textOf(card.locator('.tools')), `Tools: ${project.requiredTools.join(', ')}`);
    assert.equal(await textOf(flannelLink), 'View Project');
    await flannelLink.click();
    await expectPath(page, '/ideas/flannel-hoodie');
    assert.equal(await textOf(heading(page)), 'Flannel Hoodie');
    const design = page.getByLabel('Design', { exact: true });
    assert.deepEqual(await design.locator('option').allInnerTexts(), [
      'Hooded Flannel Overshirt', 'Plaid-Panel Pullover', 'Asymmetric Plaid Zip-Up',
    ]);
    assert.equal(await design.inputValue(), '0');
    const sketches = new Set();
    for (const [label, url, note] of [
      ['Hooded Flannel Overshirt', 'https://www.youtube.com/watch?v=G3IrgijWmbw&t=48s', /top button closes/],
      ['Plaid-Panel Pullover', 'https://garbie.substack.com/p/how-to-make-a-hoodie-more-unique', /both hand openings free/],
      ['Asymmetric Plaid Zip-Up', 'https://corianderquilts.com/thrifted-hoodie-applique-tutorial/', /opposite pocket face/],
    ]) {
      await design.selectOption({ label });
      const spec = page.getByRole('region', { name: 'Customize the spec' });
      const sketch = spec.getByRole('img', { name: `Technical sketch of Flannel Hoodie, ${label}` });
      sketches.add(await sketch.getAttribute('src'));
      assert.ok(await spec.getByText(note).isVisible());
      const tutorial = page.getByRole('link', { name: /Open Tutorial/ });
      assert.equal(await tutorial.getAttribute('href'), url);
      assert.equal(await tutorial.getAttribute('target'), '_blank');
      assert.match(await tutorial.getAttribute('rel'), /noopener/);
    }
    assert.equal(sketches.size, 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  });

  it('opens the hoodie and scrunchie specs from Top recommendations and updates their sketches', async () => {
    const page = await ctx.newPage({ viewport: { width: 360, height: 800 } });
    await toIdeas(page, { name: 'top', answers: { 4: ['Scissors', 'Needle and Thread'] } });

    for (const [title, label, option] of [
      ['Sleeveless Warm-Up Hoodie', 'Armhole fit', 'Roomier opening'],
      ['Shirt-Scrap Scrunchie', 'Fabric fullness', 'Full'],
    ]) {
      const card = cards(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });
      await card.getByRole('link', { name: /View Project/ }).click();
      await page.getByRole('heading', { name: title, exact: true }).waitFor();
      const spec = page.getByRole('region', { name: 'Customize the spec' });
      const sketch = spec.getByRole('img');
      const initialSource = await sketch.getAttribute('src');
      const initialNote = await textOf(spec.getByRole('status'));
      await spec.getByLabel(label).selectOption({ label: option });
      assert.match(await sketch.getAttribute('alt'), new RegExp(`, ${option}$`));
      assert.notEqual(await sketch.getAttribute('src'), initialSource, `${title} sketch updates`);
      assert.notEqual(await textOf(spec.getByRole('status')), initialNote, `${title} instructions update`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
      await page.getByRole('button', { name: 'Back to Ideas' }).click();
      await expectPath(page, '/ideas');
    }
  });

  it('T1–T7 / #19 shows project information and materials; Open Tutorial opens a new tab', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt' });
    await cards(page).first().getByRole('link', { name: /View Project/ }).click();
    await expectUrl(page, /\/ideas\/(.+)$/);
    const id = new URL(page.url()).pathname.split('/').pop();
    const project = PROJECTS.find((p) => p.id === id);
    assert.ok(await page.locator('.hero-image').evaluate((el) => el.complete && el.naturalWidth > 0));
    assert.equal((await page.locator('main .eyebrow').innerText()).toLowerCase(), project.projectType.toLowerCase());
    assert.equal(await textOf(heading(page)), project.title);
    assert.ok(await page.getByText(project.description, { exact: true }).isVisible());
    assert.deepEqual(await page.locator('main .tags li').allInnerTexts(), [project.difficulty, project.estimatedTime]);
    assert.deepEqual(await page.getByRole('region', { name: 'Materials' }).getByRole('listitem').allInnerTexts(), project.materials);
    assert.match(await textOf(page.locator('main .lead')), new RegExp(project.transformation.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const link = page.getByRole('link', { name: /Open Tutorial/ });
    assert.equal(await link.getAttribute('href'), project.tutorialUrl);
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.match(await link.getAttribute('rel'), /noopener/);
    // Verify the new-tab interaction without depending on the external site's uptime.
    await page.context().route(project.tutorialUrl, (route) => route.fulfill({
      contentType: 'text/html', body: '<h1>External tutorial</h1>',
    }));
    const popupPromise = page.waitForEvent('popup');
    await link.click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    assert.equal(popup.url(), project.tutorialUrl);
    await popup.close();
  });

  it('T-materials the materials list is a checklist that is remembered after leaving the page', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt' });
    const titles = await cardTitles(page);
    const project = PROJECTS.find((p) => titles.includes(p.title) && p.materials.length > 1);
    await cards(page).filter({ hasText: project.title }).getByRole('link', { name: /View Project/ }).click();
    const id = project.id;
    await expectUrl(page, new RegExp(`/ideas/${id}$`));
    const { materials } = project;
    const region = page.getByRole('region', { name: 'Materials' });
    const boxes = region.getByRole('checkbox');
    const count = region.locator('.checklist-count');

    assert.equal(await boxes.count(), materials.length);
    assert.equal(await textOf(count), `0 of ${materials.length} ready`);
    await region.getByRole('checkbox', { name: materials[0] }).check();
    assert.equal(await textOf(count), `1 of ${materials.length} ready`);

    await page.reload();
    await expectUrl(page, new RegExp(`/ideas/${id}$`));
    assert.ok(await region.getByRole('checkbox', { name: materials[0] }).isChecked());

    for (const material of materials) await region.getByRole('checkbox', { name: material }).check();
    assert.equal(await textOf(count), 'You have everything you need.');
    await region.getByRole('checkbox', { name: materials[0] }).uncheck();
    assert.equal(await textOf(count), `${materials.length - 1} of ${materials.length} ready`);
  });

  it('T8 / T9 Back to Ideas shows the same projects as before', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt', answers: { 3: ['Advanced'], 4: ['Scissors', 'Needle and Thread', 'Sewing Machine'] } });
    const before = await cardTitles(page);
    await cards(page).nth(1).getByRole('link').click();
    await expectUrl(page, /\/ideas\/.+/);
    await page.getByRole('button', { name: 'Back to Ideas' }).click();
    await expectPath(page, '/ideas');
    assert.deepEqual(await cardTitles(page), before);
  });

  it('T10 / T11 an unavailable tutorial shows a banner and disables Open Tutorial', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.route('**/data/projects.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.projects = data.projects.map((p) => (p.id === 'no-sew-tee-tote' ? { ...p, tutorialAvailable: false } : p));
      await route.fulfill({ response, json: data });
    });
    await page.go('/ideas/no-sew-tee-tote');
    await page.getByRole('heading', { name: 'No-Sew T-Shirt Tote' }).waitFor();
    assert.match(await textOf(page.getByRole('status')), /Tutorial unavailable/);
    assert.equal(await page.getByRole('button', { name: /Open Tutorial/ }).isDisabled(), true);
    assert.equal(await page.getByRole('link', { name: /Open Tutorial/ }).count(), 0);
    assert.deepEqual(await page.getByRole('region', { name: 'Materials' }).getByRole('listitem').allInnerTexts(), PROJECTS.find((p) => p.id === 'no-sew-tee-tote').materials);
    assert.ok(await page.getByRole('button', { name: 'Back to Ideas' }).isVisible());
  });

  it('#19 failed project loading can be retried without losing the selected project', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.route('**/data/projects.json', (route) => route.abort());
    await page.go('/ideas/no-sew-tee-tote');
    await page.getByRole('heading', { name: 'We couldn’t load this project' }).waitFor();
    await page.unroute('**/data/projects.json');
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('heading', { name: 'No-Sew T-Shirt Tote' }).waitFor();
    assert.ok(await page.getByRole('link', { name: /Open Tutorial/ }).isVisible());
  });

  it('#18 every displayed card opens its own details and returns to unchanged results', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'tshirt', answers: { 3: ['Advanced'], 4: ['Scissors', 'Needle and Thread', 'Sewing Machine'] } });
    const titles = await cardTitles(page);
    for (let i = 0; i < titles.length; i++) {
      await cards(page).nth(i).getByRole('link', { name: /View Project/ }).click();
      await page.getByRole('heading', { name: titles[i], exact: true }).waitFor();
      await page.getByRole('button', { name: 'Back to Ideas' }).click();
      assert.deepEqual(await cardTitles(page), titles);
    }
  });

  it('#20 changing preferences after empty results restores matching cards', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'skirt', answers: { 3: ['Advanced'], 4: ['Sewing Machine'] } });
    await page.getByRole('button', { name: 'Change Preferences' }).click();
    await expectPath(page, '/preferences');
    await page.getByRole('button', { name: 'Edit' }).click();
    await skipToExperience(page);
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Scissors', { exact: true }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await expectPath(page, '/preferences');
    await continueButton(page).click();
    const titles = await cardTitles(page);
    assert.ok(titles.length > 0);
    assert.deepEqual([...titles].sort(), expectedTitles('Skirt', 'Advanced', ['Scissors', 'Sewing Machine']).sort());
    assert.equal(await page.locator('.empty-state').count(), 0);
  });

  it('T12 a project that does not exist shows a not-found message', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.go('/ideas/no-such-project');
    assert.equal(await textOf(heading(page)), 'Project not found');
    assert.ok(await page.getByRole('link', { name: /Home page/ }).isVisible());
  });

  it('#52 shows an estimated impact card for the item type, with sources', async () => {
    const page = await ctx.newPage();
    await toIdeas(page, { name: 'pants', answers: { 3: ['Advanced'], 4: ['Scissors', 'Sewing Machine'] } });
    await cards(page).first().getByRole('link').click();
    await expectUrl(page, /\/ideas\/.+/);
    const card = page.getByRole('region', { name: 'Your impact' });
    await card.waitFor();
    const text = await textOf(card);
    assert.match(text, /Upcycling your pants instead of buying a new one saves an estimated/);
    assert.match(text, /Water 6,530 litres/);
    assert.match(text, /CO₂ emissions 15\.6 kg/);
    assert.match(text, /Textile waste kept out of landfill 0\.6 kg/);
    assert.match(text, /typical cotton pair of pants weighing about 600 g/);
    await card.getByText('Sources').click();
    const links = card.getByRole('link');
    assert.equal(await links.count(), 2);
    assert.equal(await links.first().getAttribute('target'), '_blank');
  });

  for (const width of [360, 768, 1440]) {
    it(`#52 the impact card is readable at ${width}px`, async () => {
      const page = await ctx.newPage({ viewport: { width, height: 900 } });
      await toIdeas(page, { name: 'tshirt' });
      await cards(page).first().getByRole('link').click();
      await expectUrl(page, /\/ideas\/.+/);
      const card = page.getByRole('region', { name: 'Your impact' });
      await card.waitFor();
      const box = await card.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width, 'card fits the screen');
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - window.innerWidth;
      });
      assert.ok(overflow <= 0, `page overflows by ${overflow}px`);
      const stats = await card.locator('.impact-stat').evaluateAll((elements) => {
        return elements.map((element) => {
          return Math.round(element.getBoundingClientRect().top);
        });
      });
      // Stacked on phones, side by side from 768px.
      assert.equal(new Set(stats).size, width < 768 ? 3 : 1);
    });
  }
});
