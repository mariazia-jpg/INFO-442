import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import ProjectCard from '../components/ProjectCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ActionBar, Alert, ProgressTracker, Spinner, StatusIcon, usePageTitle } from '../components/ui.jsx';
import { toolNamesFromIds } from '../data/tools.js';
import { hasSearchablePreferences, recommendProjects, suggestPreferenceChanges, summarizePreferences } from '../lib/recommend.js';
import { yourItem } from '../lib/wording.js';
import { loadPreferences, savePreferences } from '../services/preferences.js';
import { loadProjects } from '../services/projects.js';
import { clearUpload, getUpload } from '../services/upload.js';

function suggestionLabel(suggestion, currentLevel) {
  const changes = [];
  if (suggestion.projectType) changes.push(`Choose ${suggestion.projectType}`);
  if (suggestion.additionalToolIds.length) {
    changes.push(`${changes.length ? 'add' : 'Add'} ${toolNamesFromIds(suggestion.additionalToolIds).join(', ')}`);
  }
  if (suggestion.experienceLevel !== currentLevel) {
    changes.push(`${changes.length ? 'set' : 'Set'} skill level to ${suggestion.experienceLevel}`);
  }
  return `${changes.join(' and ')} to see ${suggestion.count} ${suggestion.count === 1 ? 'project' : 'projects'}`;
}

/** Recommendations (R1–R18). */
export default function Recommendations() {
  const upload = getUpload();
  const clothingType = upload?.confirmedType;
  const garmentKind = upload?.garmentKind;
  const hasCompanionGarment = Boolean(upload?.secondPhoto?.photo && upload.hasCompanionGarment);
  usePageTitle(`Ideas for ${yourItem(clothingType)}`);
  const { user } = useAuth();
  const navigate = useNavigate();
  const resultsHeading = useRef(null);
  const [state, setState] = useState({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    let prefs;
    try {
      prefs = await loadPreferences(user.id);
    } catch {
      setState({ status: 'needs-preferences' });
      return;
    }
    if (!hasSearchablePreferences(prefs)) {
      setState({ status: 'needs-preferences' });
      return;
    }
    try {
      const projects = await loadProjects();
      const matches = recommendProjects(projects, { ...prefs, clothingType, garmentKind, hasCompanionGarment });
      setState({ status: 'ready', prefs, matches, projects });
    } catch (error) {
      console.warn('Project data failed to load:', error);
      setState({ status: 'error', prefs });
    }
  }, [user.id, clothingType, garmentKind, hasCompanionGarment]);

  useEffect(() => {
    load();
  }, [load]);

  async function applySuggestion(suggestion) {
    setSaving(true);
    setSaveError(false);
    try {
      const prefs = await savePreferences(user.id, {
        experienceLevel: suggestion.experienceLevel,
        tools: toolNamesFromIds(suggestion.toolIds),
        ...(suggestion.projectType && { projectTypes: [suggestion.projectType] }),
      });
      const matches = recommendProjects(state.projects, { ...prefs, clothingType, garmentKind, hasCompanionGarment });
      setState({ ...state, prefs, matches });
      resultsHeading.current?.focus();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  // #40: start over with a new photo. Clear this upload first so the Upload
  // page opens empty and the old photo and type don't come back.
  function tryAnotherItem() {
    clearUpload();
    navigate('/upload');
  }

  // Preferences without a level or tools can't be searched; Preferences explains what's missing.
  if (state.status === 'needs-preferences') return <Navigate to="/preferences" replace />;

  const { prefs, matches } = state;
  const noMatches = state.status === 'ready' && matches.length === 0;
  const suggestions = noMatches
    ? suggestPreferenceChanges(state.projects, { ...prefs, clothingType, garmentKind, hasCompanionGarment })
    : [];

  return (
    <div className="ideas-page">
      <ProgressTracker current="Ideas" />
      <div className="ideas-heading">
        <p className="eyebrow">Your matches</p>
        <h1 ref={resultsHeading} tabIndex={-1}>Ideas for {yourItem(clothingType)}</h1>
      </div>

      {garmentKind && (
        <div className="prefs-bar">
          <span>{hasCompanionGarment ? 'Hoodie + flannel' : garmentKind === 'hoodie' ? 'Hoodie' : 'Button-up flannel'}</span>
          <Link to="/identify" className="text-link">Edit garment</Link>
        </div>
      )}

      {prefs && (
        <div className="prefs-bar">
          <span><span className="visually-hidden">Your preferences: </span>{summarizePreferences(prefs)}</span>
          <Link to="/preferences" className="text-link">Edit<span className="visually-hidden"> preferences</span></Link>
        </div>
      )}

      {state.status === 'loading' && <Spinner label="Finding projects" />}

      {state.status === 'error' && (
        <>
          <Alert>We couldn&rsquo;t load project ideas. Check your connection and try again.</Alert>
          <button type="button" className="btn btn-secondary" onClick={load}>Try again</button>
        </>
      )}

      <div role="status" aria-atomic="true">
        {noMatches && (
          <div className="centered empty-state">
            <StatusIcon>?</StatusIcon>
            <h2>No projects match your preferences.</h2>
            <p className="lead">
              There are no tutorials for this item with your current preferences.
              {suggestions.length > 0 && ' Choose a suggested change below to see projects.'}
            </p>
          </div>
        )}
        {matches?.length > 0 && (
          <span className="visually-hidden">{matches.length} {matches.length === 1 ? 'project' : 'projects'} found.</span>
        )}
      </div>

      {state.status === 'ready' && matches.length > 0 && (
        <ul className="project-list">
          {matches.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </ul>
      )}

      {noMatches && (
        <>
          {suggestions.length > 0 && (
            <ul className="recommendation-suggestions" aria-label="Suggestions for finding projects">
              {suggestions.map((suggestion) => (
                <li key={suggestion.key}>
                  <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => applySuggestion(suggestion)}>
                    {suggestionLabel(suggestion, prefs.experienceLevel)}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {saveError && <Alert>We couldn&rsquo;t update your preferences. Try again.</Alert>}
        </>
      )}

      {state.status !== 'loading' && (
        <ActionBar>
          {noMatches && (
            <button type="button" className="btn btn-primary" onClick={() => navigate('/preferences')}>
              Change Preferences
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={tryAnotherItem}>
            Try another item
          </button>
        </ActionBar>
      )}
    </div>
  );
}
