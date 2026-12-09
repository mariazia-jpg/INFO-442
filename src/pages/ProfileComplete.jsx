import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ActionBar, Alert, Spinner, StatusIcon, usePageTitle } from '../components/ui.jsx';
import ImpactSummary from '../components/ImpactSummary.jsx';
import { loadPreferences } from '../services/preferences.js';

const NOT_SET = 'Not set';

/** The onboarding confirmation and the signed-in profile share a summary. */
export default function ProfileComplete({ savedProfile = false }) {
  usePageTitle(savedProfile ? 'Profile' : 'Profile complete');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    loadPreferences(user.id)
      .then((prefs) => active && setState({ status: 'ready', prefs }))
      .catch(() => active && setState({ status: 'error' }));
    return () => { active = false; };
  }, [user.id]);

  const { prefs } = state;
  const rows = prefs
    ? [
        ['Style', prefs.styles.join(', ') || NOT_SET],
        ['Colors', prefs.colors.join(', ') || NOT_SET],
        ['Project types', prefs.projectTypes.join(', ') || NOT_SET],
        ['Experience', prefs.experienceLevel || NOT_SET],
        ['Tools', prefs.tools.join(', ') || (prefs.toolsConfigured ? 'None selected' : NOT_SET)],
      ]
    : [];

  return (
    <div className="centered">
      {savedProfile ? (
        <h1>Profile</h1>
      ) : (
        <>
          <StatusIcon>
            <svg width="32" height="32" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </StatusIcon>
          <p className="eyebrow">Profile complete</p>
          <h1>You&rsquo;re all set!</h1>
          <p className="lead">We&rsquo;ll find projects that fit your experience and tools and show the types you picked first.</p>
        </>
      )}

      {state.status === 'loading' && <Spinner label="Loading your profile" />}
      {state.status === 'error' && <Alert>We couldn&rsquo;t load your saved profile. You can update your preferences below.</Alert>}
      {prefs && (
        <dl className="summary">
          {rows.map(([label, value]) => (
            <div key={label} className="summary-row">
              <dt>{label}</dt>
              <dd className={value === NOT_SET ? 'not-set' : undefined}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {savedProfile && <ImpactSummary />}

      <ActionBar>
        {savedProfile ? (
          <Link to="/questions/1?edit=profile" className="btn btn-primary">Edit profile</Link>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => navigate('/upload')}>
            Start Upcycling
          </button>
        )}
      </ActionBar>
    </div>
  );
}
