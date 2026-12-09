import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REQUIRED_PROJECT_FIELDS, hasSearchablePreferences, recommendProjects, suggestPreferenceChanges, summarizePreferences,
} from '../../src/lib/recommend.js';
import { projectsWithTools } from '../../src/lib/projectData.js';
import { toolIdsFromNames } from '../../src/data/tools.js';
import { CLOTHING_TYPES, EXPERIENCE_LEVELS, PROJECT_TYPES, TOOLS } from '../../src/lib/constants.js';

const data = JSON.parse(readFileSync(new URL('../../public/data/projects.json', import.meta.url)));

const p = (id, clothingType, difficulty, requiredTools) => ({ id, title: id, clothingType, difficulty, requiredToolIds: toolIdsFromNames(requiredTools) });
const SAMPLE = [
  p('tee-beg-scissors', 'T-shirt', 'Beginner', ['Scissors']),
  p('tee-int-needle', 'T-shirt', 'Intermediate', ['Scissors', 'Needle and Thread']),
  p('tee-adv-machine', 'T-shirt', 'Advanced', ['Scissors', 'Sewing Machine']),
  p('tee-beg-nothing', 'T-shirt', 'Beginner', []),
  p('pants-beg', 'Pants', 'Beginner', ['Scissors']),
];
const ids = (list) => list.map((x) => x.id);
const ALL_TOOLS = toolIdsFromNames(TOOLS);

describe('recommendProjects', () => {
  it('R4 only returns the confirmed clothing type', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'Pants', experienceLevel: 'Advanced', toolIds: ALL_TOOLS });
    assert.deepEqual(ids(result), ['pants-beg']);
  });

  it('R5 Beginner sees Beginner only', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Beginner', toolIds: ALL_TOOLS });
    assert.deepEqual(ids(result).sort(), ['tee-beg-nothing', 'tee-beg-scissors']);
  });

  it('R5 Intermediate sees Beginner and Intermediate', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Intermediate', toolIds: ALL_TOOLS });
    assert.deepEqual(ids(result).sort(), ['tee-beg-nothing', 'tee-beg-scissors', 'tee-int-needle']);
  });

  it('R5 Advanced sees everything', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Advanced', toolIds: ALL_TOOLS });
    assert.equal(result.length, 4);
  });

  it('R6 excludes projects needing a tool the user lacks', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Advanced', toolIds: ['scissors'] });
    assert.deepEqual(ids(result).sort(), ['tee-beg-nothing', 'tee-beg-scissors']);
  });

  it('R15 returns an empty list when nothing matches', () => {
    assert.deepEqual(recommendProjects(SAMPLE, { clothingType: 'Skirt', experienceLevel: 'Advanced', toolIds: ALL_TOOLS }), []);
  });

  it('orders easiest first, then by title, so results are stable', () => {
    const result = recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Advanced', toolIds: ALL_TOOLS });
    assert.deepEqual(ids(result), ['tee-beg-nothing', 'tee-beg-scissors', 'tee-int-needle', 'tee-adv-machine']);
  });

  it('#43 prioritizes preferred categories without loosening the filters', () => {
    const projects = SAMPLE.map((project) => ({
      ...project,
      category: project.id === 'tee-beg-nothing' ? 'Tops' : 'Bags',
    }));
    const result = recommendProjects(projects, {
      clothingType: 'T-shirt', experienceLevel: 'Intermediate', toolIds: ['scissors'], projectTypes: ['Bags'],
    });
    assert.deepEqual(ids(result), ['tee-beg-scissors', 'tee-beg-nothing']);
  });

  it('returns nothing without a clothing type or valid level', () => {
    assert.deepEqual(recommendProjects(SAMPLE, { clothingType: null, experienceLevel: 'Advanced', toolIds: ALL_TOOLS }), []);
    assert.deepEqual(recommendProjects(SAMPLE, { clothingType: 'T-shirt', experienceLevel: 'Expert', toolIds: ALL_TOOLS }), []);
  });
});

describe('suggestPreferenceChanges', () => {
  it('#50 suggests real tool and skill changes and gives the number of matches for each', () => {
    const projects = SAMPLE.filter((project) => project.id !== 'tee-beg-nothing');
    const prefs = { clothingType: 'T-shirt', experienceLevel: 'Beginner', toolIds: ['needle-thread'] };
    const options = suggestPreferenceChanges(projects, prefs);
    assert.deepEqual(options.map(({ experienceLevel, additionalToolIds, count }) => [
      experienceLevel, additionalToolIds, count,
    ]), [
      ['Beginner', ['scissors'], 1],
      ['Intermediate', ['scissors'], 2],
      ['Advanced', ['scissors', 'sewing-machine'], 3],
    ]);
    const skillOnly = suggestPreferenceChanges(
      projects.filter((project) => project.difficulty === 'Intermediate'),
      { ...prefs, toolIds: ['scissors', 'needle-thread'] },
    );
    assert.deepEqual(skillOnly.map(({ experienceLevel, additionalToolIds }) => [experienceLevel, additionalToolIds]), [
      ['Intermediate', []],
    ]);
    assert.deepEqual(suggestPreferenceChanges(projects, { ...prefs, clothingType: 'Skirt' }), []);
  });
});

describe('preference helpers', () => {
  it('summarizes as "Level · Tools"', () => {
    assert.equal(summarizePreferences({ experienceLevel: 'Beginner', tools: ['Scissors'] }), 'Beginner · Scissors');
    assert.equal(
      summarizePreferences({ experienceLevel: 'Advanced', tools: ['Scissors', 'Sewing Machine'] }),
      'Advanced · Scissors, Sewing Machine',
    );
  });

  it('P4 / P5 / #45 needs a level and a tool answer to search', () => {
    assert.equal(hasSearchablePreferences({ experienceLevel: 'Beginner', tools: ['Scissors'] }), true);
    assert.equal(hasSearchablePreferences({ experienceLevel: null, tools: ['Scissors'] }), false);
    assert.equal(hasSearchablePreferences({ experienceLevel: 'Beginner', tools: [] }), false);
    assert.equal(hasSearchablePreferences({ experienceLevel: 'Beginner', tools: [], toolsConfigured: true }), true);
    assert.equal(summarizePreferences({ experienceLevel: 'Beginner', tools: [], toolsConfigured: true }), 'Beginner · No tools');
    assert.equal(hasSearchablePreferences(null), false);
  });
});

describe('public/data/projects.json', () => {
  const projects = projectsWithTools(data);

  it('filters a confirmed hoodie by project type, companion garment, and skill and tools', () => {
    const preferences = {
      clothingType: 'Top', garmentKind: 'hoodie', projectTypes: ['Tops'],
      experienceLevel: 'Intermediate', toolIds: ALL_TOOLS,
    };
    assert.deepEqual(ids(recommendProjects(projects, preferences)), ['sleeveless-warmup-hoodie']);
    assert.deepEqual(ids(recommendProjects(projects, { ...preferences, hasCompanionGarment: true })), ['flannel-hoodie']);
    assert.deepEqual(ids(recommendProjects(projects, {
      ...preferences, experienceLevel: 'Beginner', hasCompanionGarment: true,
    })), []);
    assert.deepEqual(ids(recommendProjects(projects, {
      ...preferences, toolIds: ['scissors'], hasCompanionGarment: true,
    })), []);
    const flannelPreferences = { ...preferences, garmentKind: 'flannel' };
    assert.deepEqual(ids(recommendProjects(projects, flannelPreferences)), [
      'cold-shoulder-crop', 'cropped-high-low-button-down',
    ]);
    assert.deepEqual(ids(recommendProjects(projects, { ...flannelPreferences, hasCompanionGarment: true })), ['flannel-hoodie']);
    const withAnyTop = ids(recommendProjects(projects, { ...preferences, garmentKind: '' }));
    assert.ok(withAnyTop.includes('shirt-scrap-scrunchie'));
    assert.ok(!withAnyTop.includes('flannel-hoodie'));
  });

  it('#50 suggests an eligible project type when the selected type has no hoodie projects', () => {
    const preferences = {
      clothingType: 'Top', garmentKind: 'hoodie', projectTypes: ['Bags'],
      experienceLevel: 'Intermediate', toolIds: ALL_TOOLS, hasCompanionGarment: true,
    };
    assert.deepEqual(recommendProjects(projects, preferences), []);
    const suggestions = suggestPreferenceChanges(projects, preferences);
    assert.deepEqual(suggestions.map(({ projectType, count }) => [projectType, count]), [['Tops', 1]]);
    assert.deepEqual(preferences.projectTypes, ['Bags']);
  });

  it('has unique ids and every required field', () => {
    assert.equal(new Set(projects.map((x) => x.id)).size, projects.length);
    for (const project of projects) {
      for (const field of REQUIRED_PROJECT_FIELDS) {
        assert.ok(project[field] !== undefined && project[field] !== '', `${project.id} is missing ${field}`);
      }
    }
  });

  it('uses only the known option values', () => {
    for (const project of projects) {
      assert.ok(CLOTHING_TYPES.includes(project.clothingType), project.id);
      assert.ok(EXPERIENCE_LEVELS.includes(project.difficulty), project.id);
      assert.ok(PROJECT_TYPES.includes(project.category), project.id);
      for (const tool of project.requiredTools) assert.ok(TOOLS.includes(tool), `${project.id}: ${tool}`);
      assert.match(project.tutorialUrl, /^https:\/\//, project.id);
      assert.equal(typeof project.tutorialAvailable, 'boolean', project.id);
    }
  });

  it('has projects for every clothing type, including a Beginner + Scissors option', () => {
    for (const type of CLOTHING_TYPES) {
      const beginner = recommendProjects(projects, { clothingType: type, experienceLevel: 'Beginner', toolIds: ['scissors', 'needle-thread'] });
      assert.ok(beginner.length > 0, `${type} has nothing for a beginner with scissors and a needle`);
    }
  });
});
