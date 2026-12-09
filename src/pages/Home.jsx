import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ActionBar, usePageTitle } from '../components/ui.jsx';
import { estimateImpact } from '../lib/impact.js';
import { assetUrl } from '../services/projects.js';

const STEPS = [
  { title: 'Upload a photo', text: 'Start with one piece from your closet.', icon: 'camera', tone: 'sage' },
  { title: 'Tell us your level', text: 'Choose your skills and tools.', icon: 'sliders', tone: 'clay' },
  { title: 'Pick an idea', text: 'Follow a tutorial and make it yours.', icon: 'sparkle', tone: 'sky' },
];

// #62: the "Why upcycle?" strip uses the same estimates as the impact card (#52).
const EXAMPLE_TYPE = 'T-shirt';

function formatNumber(value) {
  return value.toLocaleString('en-US');
}

/** H1–H5; #62 adds colour and icons to the steps and a "Why upcycle?" strip. */
export default function Home() {
  usePageTitle(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const impact = estimateImpact(EXAMPLE_TYPE);

  const stepItems = STEPS.map((step, index) => {
    return (
      <li key={step.title} className={`step-card step-${step.tone}`}>
        <span className="step-icon" aria-hidden="true"><StepIcon name={step.icon} /></span>
        <div>
          <p className="step-label">Step {index + 1}</p>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </div>
      </li>
    );
  });

  return (
    <>
      <header className="home-intro">
        <img
          className="home-hero-photo"
          src={assetUrl('images/rewear-home-hero.jpg')}
          alt="Three people in upcycled outfits, including a plaid-panel hoodie, a mended canvas jacket, and a patchwork denim bomber."
          width="1200"
          height="900"
          fetchPriority="high"
        />
        <div className="home-intro-copy">
          <p className="eyebrow">Old clothes, new life</p>
          <h1 className="display">Turn clothes you don&rsquo;t wear into something you love</h1>
          <p className="lead">Snap a photo and find simple projects made for your skills and tools.</p>
          <ActionBar>
            <button type="button" className="btn btn-primary" onClick={() => navigate(user ? '/upload' : '/signup')}>
              Get Started
            </button>
          </ActionBar>
        </div>
      </header>

      <section className="how-it-works" aria-labelledby="how-heading">
        <h2 id="how-heading" className="eyebrow">How it works</h2>
        <ol className="steps">{stepItems}</ol>
      </section>

      <section className="why-upcycle" aria-labelledby="why-heading">
        <h2 id="why-heading">Why upcycle?</h2>
        <p>Upcycling one cotton T-shirt instead of buying a new one saves an <strong>estimated</strong>:</p>
        <dl className="why-stats">
          <div>
            <dt>Water</dt>
            <dd>{formatNumber(impact.waterLitres)} litres</dd>
          </div>
          <div>
            <dt>CO₂ emissions</dt>
            <dd>{formatNumber(impact.co2Kg)} kg</dd>
          </div>
          <div>
            <dt>Textile waste kept out of landfill</dt>
            <dd>{formatNumber(impact.wasteKg)} kg</dd>
          </div>
        </dl>
        <p className="small muted">Every project page shows the estimate for its item and links to the sources.</p>
      </section>
    </>
  );
}

/** Decorative step icons (#62). */
function StepIcon({ name }) {
  if (name === 'camera') {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" focusable="false">
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (name === 'sliders') {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" focusable="false">
        <path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="9" cy="7" r="2.2" fill="var(--white)" stroke="currentColor" strokeWidth="2" />
        <circle cx="15" cy="12" r="2.2" fill="var(--white)" stroke="currentColor" strokeWidth="2" />
        <circle cx="8" cy="17" r="2.2" fill="var(--white)" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" focusable="false">
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M19 3v4M17 5h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
