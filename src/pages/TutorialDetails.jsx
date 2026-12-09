import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MaterialsChecklist from '../components/MaterialsChecklist.jsx';
import { ActionBar, Alert, ProgressTracker, Spinner, usePageTitle } from '../components/ui.jsx';
import ImpactCard from '../components/ImpactCard.jsx';
import MarkDoneButton from '../components/MarkDoneButton.jsx';
import ProjectSpec, { getProjectSpec } from '../components/ProjectSpec.jsx';
import { assetUrl, findProject } from '../services/projects.js';

/** Tutorial Details (T1–T12). */
export default function TutorialDetails() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    findProject(projectId)
      .then((project) => active && setState(project ? { status: 'ready', project } : { status: 'not-found' }))
      .catch(() => active && setState({ status: 'error' }));
    return () => {
      active = false;
    };
  }, [projectId, retryCount]);

  const project = state.project;
  usePageTitle(project ? project.title : state.status === 'not-found' ? 'Project not found' : 'Project');

  const backToIdeas = (
    <button type="button" className="btn btn-secondary" onClick={() => navigate('/ideas')}>
      Back to Ideas
    </button>
  );

  if (state.status === 'loading') {
    return (
      <>
        <ProgressTracker current="Ideas" />
        <Spinner label="Loading project" />
      </>
    );
  }

  if (state.status !== 'ready') {
    const notFound = state.status === 'not-found';
    return (
      <>
        <ProgressTracker current="Ideas" />
        <h1>{notFound ? 'Project not found' : 'We couldn’t load this project'}</h1>
        <Alert>
          {notFound
            ? 'We couldn’t find that project. It may have been removed.'
            : 'Check your connection and try again.'}
        </Alert>
        <p><Link to="/" className="text-link">Go to the Home page</Link></p>
        <ActionBar>
          {!notFound && (
            <button type="button" className="btn btn-primary" onClick={() => setRetryCount((count) => count + 1)}>
              Try again
            </button>
          )}
          {backToIdeas}
        </ActionBar>
      </>
    );
  }

  const adjustableSpec = getProjectSpec(project);
  const available = project.tutorialAvailable !== false && Boolean(project.tutorialUrl);
  const hasDesignOptions = Boolean(project.designOptions?.length);

  return (
    <>
      <ProgressTracker current="Ideas" />
      {!available && (
        <Alert tone="info">
          <strong>Tutorial unavailable.</strong> This tutorial may not be available right now. Try another project.
        </Alert>
      )}
      {!adjustableSpec && (
        <figure className="tutorial-preview">
          <img className="hero-image" src={assetUrl(project.image)} alt={`Example result for ${project.title}`} width="600" height="400" />
          <figcaption>Example result</figcaption>
        </figure>
      )}
      <p className="eyebrow">{project.projectType}</p>
      <h1>{project.title}</h1>
      {adjustableSpec && (
        <ProjectSpec
          key={project.id}
          projectId={project.id}
          title={project.title}
          spec={adjustableSpec}
          tutorialUrl={available && hasDesignOptions ? project.tutorialUrl : undefined}
        />
      )}
      <ul className="tags" aria-label="Difficulty and time">
        <li>{project.difficulty}</li>
        <li>{project.estimatedTime}</li>
      </ul>
      <p className="lead">{project.transformation}</p>
      <p>{project.description}</p>
      <p className="tools"><span className="muted">Tools:</span> {project.requiredTools.join(', ')}</p>
      <MaterialsChecklist projectId={project.id} materials={project.materials} />
      {project.designSpec && (
        <section className="design-spec" aria-labelledby="design-spec-heading">
          <h2 id="design-spec-heading">Construction notes</h2>
          {!adjustableSpec && <figure>
            <img src={assetUrl(project.designSpec.image)} alt={project.designSpec.imageAlt} width="720" height="480" loading="lazy" />
            <figcaption>Front and back concept sketches</figcaption>
          </figure>}
          <dl>
            {project.designSpec.details.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {available && project.tutorialSource && !hasDesignOptions && (
        <p className="muted small">Tutorial by {project.tutorialSource}</p>
      )}
      <ImpactCard clothingType={project.clothingType} />
      <MarkDoneButton key={project.id} projectId={project.id} />

      <ActionBar>
        {available && !hasDesignOptions && (
          <a className="btn btn-primary" href={project.tutorialUrl} target="_blank" rel="noopener noreferrer">
            Open Tutorial <span aria-hidden="true">↗</span>
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
        {!available && (
          <button type="button" className="btn btn-primary" disabled>
            Open Tutorial <span aria-hidden="true">↗</span>
          </button>
        )}
        {backToIdeas}
      </ActionBar>
    </>
  );
}
