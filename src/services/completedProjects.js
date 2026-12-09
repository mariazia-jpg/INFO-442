import { getCurrentUser } from './accounts.js';
import { KEYS, readJsonSafe, writeJson } from './storage.js';

// Which projects the logged-in user has marked as done (#61), kept per account
// so they are still there after logging out and back in. Only the project id
// and date are saved; the Profile looks up each project's clothing type to
// add up the estimated impact. Keep these signatures when moving to a database.

function key() {
  const user = getCurrentUser();
  return user ? KEYS.completed(user.id) : null;
}

/** @returns {{ projectId: string, completedAt: string }[]} oldest first */
export function loadCompletedProjects() {
  const storageKey = key();
  if (!storageKey) return [];
  const saved = readJsonSafe(storageKey, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter((entry) => {
    return entry && typeof entry.projectId === 'string';
  });
}

export function isProjectCompleted(projectId) {
  return loadCompletedProjects().some((entry) => {
    return entry.projectId === projectId;
  });
}

/** Marks a project as done or not done. Returns false if it couldn't be saved. */
export function setProjectCompleted(projectId, completed) {
  const storageKey = key();
  if (!storageKey) return false;
  const others = loadCompletedProjects().filter((entry) => {
    return entry.projectId !== projectId;
  });
  const next = completed ? [...others, { projectId, completedAt: new Date().toISOString() }] : others;
  try {
    writeJson(storageKey, next);
    return true;
  } catch {
    return false;
  }
}
