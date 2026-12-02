import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ActionBar, Alert, usePageTitle } from '../components/ui.jsx';
import { MIN_PASSWORD_LENGTH } from '../lib/constants.js';

const MESSAGES = {
  'email-required': 'Enter your email.',
  'password-required': 'Enter a password.',
  'invalid-email': 'Enter a valid email address, like name@example.com.',
  'weak-password': `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  'email-in-use': 'This email is already in use.',
};

const FIELD_FOR = {
  'email-required': 'email',
  'invalid-email': 'email',
  'email-in-use': 'email',
  'password-required': 'password',
  'weak-password': 'password',
};

const NO_ERRORS = { email: null, password: null, form: null };

/** Turns an AccountError into one error per field, plus `form` for anything else. */
function errorsFrom(problem) {
  const code = problem.code || 'unknown';
  if (problem.fields) return { ...NO_ERRORS, ...problem.fields };
  if (FIELD_FOR[code]) return { ...NO_ERRORS, [FIELD_FOR[code]]: code };
  return { ...NO_ERRORS, form: code };
}

/** An error shown under its field. role="alert" makes screen readers announce it (NF-A5). */
function FieldError({ id, code }) {
  return (
    <p id={id} className="hint hint-error" role="alert">
      {MESSAGES[code]}
    </p>
  );
}

/** S1–S12 */
export default function SignUp() {
  usePageTitle('Create your account');
  const { user, signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState(NO_ERRORS);
  const [busy, setBusy] = useState(false);

  // #47: a signed-in user doesn't need a new account; send them to Upload, like
  // Get Started does (H5). `busy` is still true right after a successful sign-up,
  // so this doesn't race the move to Question 1.
  if (user && !busy) return <Navigate to="/upload" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await signUp(email, password);
      navigate('/questions/1');
    } catch (problem) {
      setErrors(errorsFrom(problem)); // #48: every field's problem at once
      setBusy(false);
    }
  }

  // The password hint already states the length rule, so hide it while the
  // too-short error says the same thing.
  const showHint = errors.password !== 'weak-password';
  const passwordDescribedBy = [showHint && 'signup-password-hint', errors.password && 'signup-password-error']
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <p className="eyebrow">Welcome to ReWear</p>
      <h1>Create your account</h1>
      <p className="lead">Save your style preferences and favorite upcycling projects.</p>

      {errors.form && <Alert id="signup-error">Something went wrong. Please try again.</Alert>}

      <form id="signup-form" className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
          />
          {errors.email && <FieldError id="signup-email-error" code={errors.email} />}
        </div>
        <div className="field">
          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password) || undefined}
            aria-describedby={passwordDescribedBy || undefined}
          />
          {errors.password && <FieldError id="signup-password-error" code={errors.password} />}
          {showHint && (
            <p id="signup-password-hint" className="hint">
              Password must contain {MIN_PASSWORD_LENGTH} or more characters.
            </p>
          )}
        </div>
        <p className="form-switch">
          <Link to="/login">Already have an account? Log in</Link>
        </p>
      </form>

      <ActionBar>
        <button type="submit" form="signup-form" className="btn btn-primary" disabled={busy}>
          Create Account
        </button>
      </ActionBar>
    </>
  );
}
