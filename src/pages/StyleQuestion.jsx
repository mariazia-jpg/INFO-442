import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ActionBar, Alert, usePageTitle } from '../components/ui.jsx';
import { COLORS, EXPERIENCE_LEVELS, PROJECT_TYPES, STYLES, TOOLS } from '../lib/constants.js';
import { loadPreferencesOrEmpty, savePreferences } from '../services/preferences.js';
import { assetUrl } from '../services/projects.js';

// Q6–Q11: the five questions and their options.
const QUESTIONS = [
  {
    field: 'styles',
    title: 'Which styles feel like you?',
    hint: 'Choose as many as you like.',
    multiple: true,
    layout: 'cards',
    options: STYLES.map((style) => ({ value: style.name, image: style.image })),
  },
  {
    field: 'colors',
    title: 'What colors do you wear most?',
    hint: 'Select all your go-to shades.',
    multiple: true,
    layout: 'swatches',
    options: COLORS.map((color) => ({ value: color.name, swatch: color.swatch })),
  },
  {
    field: 'projectTypes',
    title: 'What would you like to make?',
    hint: 'Pick any projects that interest you.',
    multiple: true,
    layout: 'grid',
    options: PROJECT_TYPES.map((value) => ({ value })),
  },
  {
    field: 'experienceLevel',
    title: 'How experienced are you with sewing?',
    hint: 'We’ll match projects to your comfort level.',
    multiple: false,
    layout: 'list',
    options: EXPERIENCE_LEVELS.map((value) => ({ value })),
  },
  {
    field: 'tools',
    title: 'Which tools do you have?',
    hint: 'Select everything you can use right now. To clear your saved tools, uncheck them and select Next.',
    multiple: true,
    layout: 'list',
    options: TOOLS.map((value) => ({ value })),
  },
];

export const QUESTION_COUNT = QUESTIONS.length;

function toSelection(question, saved) {
  const value = saved?.[question.field];
  if (question.multiple) return Array.isArray(value) ? value : [];
  return value ? [value] : [];
}

/**
 * Q1–Q21. The edit mode returns the user to the page where they started editing.
 */
export default function StyleQuestion({ step }) {
  const question = QUESTIONS[step - 1];
  usePageTitle(`Question ${step} of ${QUESTION_COUNT}`);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const editMode = new URLSearchParams(location.search).get('edit');
  const returnTo = editMode === 'profile' ? '/profile' : editMode === '1' ? '/preferences' : null;
  const query = returnTo ? location.search : '';

  const [selected, setSelected] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectionChanged, setSelectionChanged] = useState(false);
  const [toolsConfigured, setToolsConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // Q16 / P6: show what the user saved earlier.
  useEffect(() => {
    let active = true;
    loadPreferencesOrEmpty(user.id).then((saved) => {
      if (!active) return;
      setSelected(toSelection(question, saved));
      setToolsConfigured(saved.toolsConfigured);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [user.id, question]);

  function toggle(value) {
    setSelectionChanged(true);
    if (!question.multiple) {
      setSelected([value]); // Q14: one experience level at a time
      return;
    }
    setSelected((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
  }

  // Where Next and Skip lead. Moving to the next question records which
  // question it came from, so Back there can return through browser history.
  const forward =
    step < QUESTION_COUNT
      ? { to: `/questions/${step + 1}${query}`, state: { fromQuestion: step } }
      : { to: returnTo || '/profile-complete' };

  const canClearTools = question.field === 'tools' && (selectionChanged || toolsConfigured);
  const canClearProfileAnswer = editMode === 'profile' && question.multiple && selectionChanged;
  const canSave = loaded && !busy && (selected.length > 0 || canClearTools || canClearProfileAnswer);

  function goForward() {
    navigate(forward.to, { state: forward.state });
  }

  async function handleNext() {
    if (!canSave) return;
    setBusy(true);
    setSaveError(false);
    const value = question.multiple
      ? question.options.map((o) => o.value).filter((v) => selected.includes(v))
      : selected[0];
    try {
      await savePreferences(user.id, { [question.field]: value });
      goForward();
    } catch {
      setBusy(false);
      setSaveError(true);
    }
  }

  // True when this run of questions started from a direct visit (typed URL,
  // bookmark or refresh), so there is no app page in history before it.
  const directEntry = location.key === 'default' || Boolean(location.state?.directEntry);

  /**
   * Back never adds a history entry (#42). Pushing the previous question used
   * to leave the later question behind it in history, so Back on Question 1
   * (which goes back in history, Q17) landed on Question 2 again.
   */
  function handleBack() {
    if (step > 1) {
      if (location.state?.fromQuestion === step - 1) {
        navigate(-1); // reached by Next or Skip: step back through history
      } else {
        // Opened partway through (Edit on Preferences starts at Question 4):
        // swap this entry for the previous question, so Question 1's Back
        // still leads to the page before the questions.
        navigate(`/questions/${step - 1}${query}`, { replace: true, state: { directEntry } });
      }
    } else if (!directEntry) {
      navigate(-1); // Q17: whatever page came before Question 1
    } else {
      navigate(returnTo || '/');
    }
  }

  const inputType = question.multiple ? 'checkbox' : 'radio';
  const progress = Math.round((step / QUESTION_COUNT) * 100);

  return (
    <>
      <div className="question-progress">
        <p className="question-count">Question {step} of {QUESTION_COUNT}</p>
        <div className="bar" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
      </div>
      <div className="question-nav">
        <button type="button" className="text-link" onClick={handleBack}>
          <span aria-hidden="true">←</span> Back
        </button>
        <Link to={forward.to} state={forward.state} className="text-link">
          Skip
        </Link>
      </div>

      <h1 id="question-title">{question.title}</h1>
      <p className="lead" id="question-hint">{question.hint}</p>

      <fieldset className={`options options-${question.layout}`} aria-labelledby="question-title" aria-describedby="question-hint">
        {question.options.map((option) => {
          const isSelected = selected.includes(option.value);
          const id = `option-${question.field}-${option.value.replace(/\W+/g, '-').toLowerCase()}`;
          return (
            <label key={option.value} htmlFor={id} className={`option${isSelected ? ' selected' : ''}`}>
              <input
                id={id}
                type={inputType}
                name={question.field}
                value={option.value}
                checked={isSelected}
                disabled={!loaded || busy}
                onChange={() => toggle(option.value)}
              />
              {option.image && <img src={assetUrl(option.image)} alt={`${option.value} style example`} width="160" height="120" />}
              {option.swatch && <span className={`swatch ${option.swatch}`} aria-hidden="true" />}
              <span className="option-label">{option.value}</span>
            </label>
          );
        })}
      </fieldset>

      {saveError && <Alert>We couldn&rsquo;t save your answer. Try again.</Alert>}
      <ActionBar>
        <button type="button" className="btn btn-primary" disabled={!canSave} onClick={handleNext}>
          Next
        </button>
      </ActionBar>
    </>
  );
}
