import { EXPERIENCE_LEVELS } from './constants.js';

const rank = (level) => EXPERIENCE_LEVELS.indexOf(level);

function fitsGarment(project, { clothingType, garmentKind, hasCompanionGarment }, preferred) {
  if (project.clothingType !== clothingType) return false;
  if (clothingType !== 'Top' || !garmentKind) return !project.needsCompanionGarment;
  return project.garmentKinds?.includes(garmentKind)
    && Boolean(project.needsCompanionGarment) === Boolean(hasCompanionGarment)
    && (!preferred.size || preferred.has(project.category));
}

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
export function recommendProjects(projects, prefs) {
  const { clothingType, experienceLevel, toolIds, projectTypes } = prefs;
  const userRank = rank(experienceLevel);
  if (!clothingType || userRank < 0) return [];
  const owned = new Set(toolIds || []);
  const preferred = new Set(Array.isArray(projectTypes) ? projectTypes : []);

  return projects
    .filter((project) => fitsGarment(project, prefs, preferred))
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
  const preferred = new Set(Array.isArray(prefs.projectTypes) ? prefs.projectTypes : []);
  const suggestions = new Map();
  const compatible = projects.filter((project) => fitsGarment(project, prefs, preferred));
  const changeProjectType = compatible.length === 0 && preferred.size > 0;
  const unrestricted = new Set();
  const candidates = changeProjectType
    ? projects.filter((project) => fitsGarment(project, prefs, unrestricted))
    : compatible;

  for (const project of candidates) {
    const difficulty = rank(project.difficulty);
    if (difficulty < 0 || !Array.isArray(project.requiredToolIds)) continue;
    const projectType = changeProjectType ? project.category : null;
    const projectTypes = projectType ? [projectType] : prefs.projectTypes;
    const skillChanged = difficulty > level;
    const experienceLevel = skillChanged ? project.difficulty : prefs.experienceLevel;
    const additionalToolIds = project.requiredToolIds.filter((id) => !owned.has(id)).sort();
    const changeCount = additionalToolIds.length + Number(skillChanged) + Number(Boolean(projectType));
    if (!changeCount) continue;

    const key = JSON.stringify([projectType, experienceLevel, additionalToolIds]);
    if (suggestions.has(key)) continue;

    const toolIds = [...owned, ...additionalToolIds];
    const count = recommendProjects(projects, { ...prefs, projectTypes, experienceLevel, toolIds }).length;
    if (count) suggestions.set(key, { key, projectType, experienceLevel, additionalToolIds, toolIds, changeCount, count });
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
