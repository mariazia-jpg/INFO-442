// Style Questions (Q1–Q21) and Profile Complete (PC1–PC5).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { answerQuestions, expectPath, expectUrl, heading, reachPreferences, setup, signUp, textOf } from './helpers.js';

const ctx = setup();

const next = (page) => page.getByRole('button', { name: 'Next' });
const back = (page) => page.getByRole('button', { name: 'Back' });
const skip = (page) => page.getByRole('link', { name: 'Skip', exact: true });
const optionLabels = (page) => page.locator('fieldset .option-label').allInnerTexts();
const checked = (page, label) => page.getByLabel(label, { exact: true }).isChecked();

describe('Style questions', () => {
  it('Q1–Q4 progress, Back, Skip, and Next disabled until something is chosen', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    for (let step = 1; step <= 4; step++) {
      await expectPath(page, `/questions/${step}`);
      assert.equal(await textOf(page.locator('.question-count')), `Question ${step} of 4`);
      assert.ok(await back(page).isVisible());
      assert.ok(await skip(page).isVisible());
      assert.equal(await next(page).isDisabled(), true, `Next disabled on Q${step}`);
      await page.locator('fieldset input').first().check();
      assert.equal(await next(page).isEnabled(), true, `Next enabled on Q${step}`);
      await next(page).click();
    }
    await expectPath(page, '/profile-complete');
  });

  it('Q6–Q11 each question shows exactly the listed options', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    const expected = {
      1: ['Tote bag', 'Top', 'Skirt', 'Shorts', 'Scrunchie', 'Pouch'],
      2: ['XS', 'S', 'M', 'L', 'XL'],
      3: ['Beginner', 'Intermediate', 'Advanced'],
      4: ['Scissors', 'Needle and Thread', 'Sewing Machine'],
    };
    const titles = {
      1: 'What do you want to make?',
      2: 'What size do you usually wear?',
    };
    for (let step = 1; step <= 4; step++) {
      await page.go(`/questions/${step}`);
      assert.deepEqual(await optionLabels(page), expected[step], `Q${step}`);
      if (titles[step]) assert.equal(await textOf(heading(page)), titles[step]);
    }
    // #51: what to make and tools are checkboxes; size is a single choice.
    await page.go('/questions/1');
    assert.equal(await page.locator('fieldset input[type="checkbox"]').count(), 6);
    await page.go('/questions/2');
    assert.equal(await page.locator('fieldset input[type="radio"]').count(), 5);
    await page.go('/questions/4');
    assert.equal(await page.locator('fieldset input[type="checkbox"]').count(), 3);
  });

  it('Q12 / Q13 multi-select questions select several and toggle off', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    for (const [step, a, b] of [[1, 'Tote bag', 'Top'], [4, 'Scissors', 'Sewing Machine']]) {
      await page.go(`/questions/${step}`);
      await page.getByLabel(a, { exact: true }).check();
      await page.getByLabel(b, { exact: true }).check();
      assert.ok((await checked(page, a)) && (await checked(page, b)), `Q${step} both selected`);
      await page.getByLabel(a, { exact: true }).uncheck();
      assert.equal(await checked(page, a), false, `Q${step} toggled off`);
      assert.equal(await checked(page, b), true);
    }
  });

  it('Q14 Question 2 keeps only one size and Question 3 only one experience level', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    for (const [step, a, b] of [[2, 'S', 'XL'], [3, 'Beginner', 'Advanced']]) {
      await page.go(`/questions/${step}`);
      await page.getByLabel(a, { exact: true }).check();
      await page.getByLabel(b, { exact: true }).check();
      assert.equal(await checked(page, a), false, `Q${step}`);
      assert.equal(await checked(page, b), true, `Q${step}`);
    }
  });

  it('Q15 / Q16 Next moves forward and Back keeps earlier answers', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await page.getByLabel('Skirt', { exact: true }).check();
    await page.getByLabel('Pouch', { exact: true }).check();
    await next(page).click();
    await expectPath(page, '/questions/2');
    await page.getByLabel('M', { exact: true }).check();
    await next(page).click();
    await expectPath(page, '/questions/3');
    await back(page).click();
    await expectPath(page, '/questions/2');
    assert.equal(await checked(page, 'M'), true);
    await back(page).click();
    await expectPath(page, '/questions/1');
    assert.equal(await checked(page, 'Skirt'), true);
    assert.equal(await checked(page, 'Pouch'), true);
  });

  it('Q17 Back on Question 1 returns to the page before it', async () => {
    const page = await ctx.newPage();
    await signUp(page); // Sign Up → Question 1
    await back(page).click();
    // The page before is Sign Up. The new account is signed in, so Sign Up
    // sends it on to Clothing Upload (#47) instead of showing the form again.
    await expectPath(page, '/upload');
  });

  it('#42 Back on Question 1 never moves forward, after Next or Back', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await page.locator('fieldset input').first().check();
    await next(page).click();
    await expectPath(page, '/questions/2');
    await back(page).click();
    await expectPath(page, '/questions/1');
    await back(page).click();
    await expectPath(page, '/upload'); // the page before Question 1 (see Q17)
  });

  it('#42 Back from Edit on Preferences walks down to Question 1, then returns to Preferences', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.getByRole('button', { name: 'Edit' }).click();
    let step = Number((await textOf(page.locator('.question-count'))).match(/Question (\d+)/)[1]);
    while (step > 1) {
      await back(page).click();
      step -= 1;
      await expectUrl(page, new RegExp(`/questions/${step}\\?edit=1$`));
    }
    await back(page).click();
    await expectPath(page, '/preferences');
  });

  it('#42 Back on Question 1 opened directly in edit mode returns to Preferences', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page);
    await page.go('/questions/1?edit=1');
    await back(page).click();
    await expectPath(page, '/preferences');
  });

  it('Q18 / Q20 Skip moves on without answering; Skip on Question 4 shows Profile Complete', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    for (let step = 1; step <= 3; step++) {
      await skip(page).click();
      await expectPath(page, `/questions/${step + 1}`);
    }
    await skip(page).click();
    await expectPath(page, '/profile-complete');
  });

  it('Q19 Next on Question 4 with a tool shows Profile Complete', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await answerQuestions(page);
    await expectPath(page, '/profile-complete');
  });

  it('Q21 / P6 Edit from Preferences opens Question 1 and returns to Preferences with the update', async () => {
    const page = await ctx.newPage();
    await reachPreferences(page); // size M · Beginner · Scissors
    await page.getByRole('button', { name: 'Edit' }).click();
    await expectUrl(page, /\/questions\/1\?edit=1$/);
    await page.getByLabel('Shorts', { exact: true }).check();
    await next(page).click();
    await expectUrl(page, /\/questions\/2\?edit=1$/);
    assert.equal(await checked(page, 'M'), true, 'saved size is selected (P6)');
    await page.getByLabel('S', { exact: true }).check();
    await next(page).click();
    await expectUrl(page, /\/questions\/3\?edit=1$/);
    assert.equal(await checked(page, 'Beginner'), true, 'saved level is selected (P6)');
    await page.getByLabel('Advanced', { exact: true }).check();
    await next(page).click();
    await expectUrl(page, /\/questions\/4\?edit=1$/);
    await page.getByLabel('Sewing Machine', { exact: true }).check();
    await next(page).click();
    await expectPath(page, '/preferences');
    assert.match(await textOf(page.locator('.prefs-summary')), /Advanced · Scissors, Sewing Machine/);
    assert.match(await textOf(page.locator('.prefs-card')), /Making\s*Shorts/);
    assert.match(await textOf(page.locator('.prefs-card')), /Size\s*S\b/);

    // Skip on the last question in edit mode also returns to Preferences.
    await page.getByRole('button', { name: 'Edit' }).click();
    await expectUrl(page, /\/questions\/1\?edit=1$/);
    for (let step = 1; step <= 4; step++) await skip(page).click();
    await expectPath(page, '/preferences');
  });
});

describe('Profile Complete page', () => {
  it('PC1–PC3 shows what to make, size, experience level and tools', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await answerQuestions(page, { 1: ['Top', 'Pouch'], 2: ['XS'], 3: ['Intermediate'], 4: ['Scissors', 'Needle and Thread'] });
    await expectPath(page, '/profile-complete');
    assert.equal(await textOf(heading(page)), 'You’re all set!');
    const summary = await textOf(page.locator('.summary'));
    assert.match(summary, /Making\s*Top, Pouch/);
    assert.match(summary, /Size\s*XS/);
    assert.match(summary, /Experience\s*Intermediate/);
    assert.match(summary, /Tools\s*Scissors, Needle and Thread/);
  });

  it('PC4 skipped answers show "Not set"', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await answerQuestions(page, { 1: null, 2: null, 3: null, 4: null });
    const summary = await textOf(page.locator('.summary'));
    assert.match(summary, /Making\s*Not set/);
    assert.match(summary, /Size\s*Not set/);
    assert.match(summary, /Experience\s*Not set/);
    assert.match(summary, /Tools\s*Not set/);
  });

  it('PC5 Start Upcycling shows Clothing Upload', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await answerQuestions(page);
    await page.getByRole('button', { name: 'Start Upcycling' }).click();
    await expectPath(page, '/upload');
  });
});

describe('Saved Profile page', () => {
  it('#38 opens from the menu and saves an edited answer without uploading a photo', async () => {
    const page = await ctx.newPage();
    await signUp(page);
    await answerQuestions(page, { 1: ['Tote bag'] });
    await expectPath(page, '/profile-complete');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('link', { name: 'Profile', exact: true }).click();
    await expectPath(page, '/profile');
    assert.equal(await textOf(heading(page)), 'Profile');
    const summary = page.locator('.summary');
    assert.match(await textOf(summary), /Making\s*Tote bag.*Size\s*M/);

    await page.getByRole('link', { name: 'Edit profile' }).click();
    await expectUrl(page, /\/questions\/1\?edit=profile$/);
    await page.getByLabel('Tote bag', { exact: true }).uncheck();
    await page.getByLabel('Shorts', { exact: true }).check();
    await next(page).click();
    for (let step = 2; step <= 4; step++) {
      await expectPath(page, `/questions/${step}`);
      await skip(page).click();
    }
    await expectPath(page, '/profile');
    assert.match(await textOf(summary), /Making\s*Shorts.*Size\s*M/);
    await page.reload();
    assert.match(await textOf(summary), /Making\s*Shorts/);
  });
});
