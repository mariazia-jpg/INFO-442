import { useState } from 'react';
import { isProjectCompleted, setProjectCompleted } from '../services/completedProjects.js';

/** #61: lets the user mark a project as done so it counts toward their Profile impact. */
export default function MarkDoneButton({ projectId }) {
  const [completed, setCompleted] = useState(() => {
    return isProjectCompleted(projectId);
  });
  const [saveFailed, setSaveFailed] = useState(false);

  function handleToggle() {
    const next = !completed;
    if (setProjectCompleted(projectId, next)) {
      setCompleted(next);
      setSaveFailed(false);
    } else {
      setSaveFailed(true);
    }
  }

  return (
    <div className="mark-done">
      {/* aria-live, not role="status": the page's banner already uses that role. */}
      <p className="mark-done-status" aria-live="polite">
        {completed && (
          <>
            <span aria-hidden="true">✓ </span>You finished this project. It counts toward your impact on your Profile.
          </>
        )}
        {saveFailed && 'We couldn’t save that. Try again.'}
      </p>
      <button type="button" className="btn btn-secondary" onClick={handleToggle}>
        {completed ? 'Mark as not done' : 'Mark as done'}
      </button>
    </div>
  );
}
