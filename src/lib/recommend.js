import { EXPERIENCE_LEVELS } from './constants.js';

const rank = (level) => EXPERIENCE_LEVELS.indexOf(level);

/**
 * Picks the upcycling projects that fit the user's item and saved preferences.
 *
 * R4: only projects for the confirmed clothing type.
 * R5: difficulty at or below the user's level
 *     (Beginner → Beginner; Intermediate → Beginner + Intermediate; Advanced → all).
 * R6: every required tool must be one the user has.
 *
 * Preferred project categories come first. Within each group, results are
 * ordered from easiest to hardest, then by title (T9).
 */
export function recommendProjects(projects, { clothingType, experienceLevel, toolIds, projectTypes }) {
  const userRank = rank(experienceLevel);
  if (!clothingType || userRank < 0) return [];
  const owned = new Set(toolIds || []);
  const preferred = new Set(Array.isArray(projectTypes) ? projectTypes : []);

  return projects
    .filter((project) => project.clothingType === clothingType)
    .filter((project) => {
      const projectRank = rank(project.difficulty);
      return projectRank >= 0 && projectRank <= userRank;
    })
    .filter((project) => Array.isArray(project.requiredToolIds) && project.requiredToolIds.every((id) => owned.has(id)))
    .sort((a, b) =>
      Number(preferred.has(b.category)) - Number(preferred.has(a.category))
      || rank(a.difficulty) - rank(b.difficulty)
      || a.title.localeCompare(b.title),
    );
}

/** Find small changes to the current choices that would return matching projects. */
export function suggestPreferenceChanges(projects, prefs) {
  const level = rank(prefs.experienceLevel);
  const owned = new Set(prefs.toolIds || []);
  const suggestions = new Map();

  for (const project of projects) {
    const difficulty = rank(project.difficulty);
    if (project.clothingType !== prefs.clothingType || difficulty < 0 || !Array.isArray(project.requiredToolIds)) {
      continue;
    }
    const skillChanged = difficulty > level;
    const experienceLevel = skillChanged ? project.difficulty : prefs.experienceLevel;
    const additionalToolIds = project.requiredToolIds.filter((id) => !owned.has(id)).sort();
    const changeCount = additionalToolIds.length + Number(skillChanged);
    if (!changeCount) continue;

    const key = JSON.stringify([experienceLevel, additionalToolIds]);
    if (suggestions.has(key)) continue;

    const toolIds = [...owned, ...additionalToolIds];
    const count = recommendProjects(projects, { ...prefs, experienceLevel, toolIds }).length;
    suggestions.set(key, { key, experienceLevel, additionalToolIds, toolIds, changeCount, count });
  }

  return [...suggestions.values()]
    .sort((a, b) => a.changeCount - b.changeCount || b.count - a.count)
    .slice(0, 3);
}

/** "Beginner · Scissors, Needle and Thread" — the summary shown on Preferences and Recommendations. */
export function summarizePreferences({ experienceLevel, tools, toolsConfigured }) {
  const toolSummary = tools?.length ? tools.join(', ') : toolsConfigured && 'No tools';
  return [experienceLevel, toolSummary].filter(Boolean).join(' · ');
}

/** Searching requires a skill level and a saved answer about tools (P4, P5). */
export function hasSearchablePreferences(prefs) {
  return Boolean(prefs && rank(prefs.experienceLevel) >= 0 && (prefs.tools?.length || prefs.toolsConfigured === true));
}

/** Checks one project record has every field the pages need. Used by the data tests. */
export const REQUIRED_PROJECT_FIELDS = [
  'id', 'title', 'description', 'transformation', 'image', 'clothingType', 'projectType',
  'category', 'difficulty', 'requiredTools', 'estimatedTime', 'tutorialUrl', 'tutorialAvailable',
];
