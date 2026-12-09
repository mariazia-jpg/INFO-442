import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Spinner } from './ui.jsx';
import { sumImpact } from '../lib/impact.js';
import { loadCompletedProjects } from '../services/completedProjects.js';
import { loadProjects } from '../services/projects.js';

function formatNumber(value) {
  return value.toLocaleString('en-US');
}

/** #61: the user's completed projects and their total estimated impact, on the Profile. */
export default function ImpactSummary() {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const completed = loadCompletedProjects();
    if (completed.length === 0) {
      setState({ status: 'ready', projects: [] });
      return undefined;
    }
    loadProjects()
      .then((allProjects) => {
        // Skip projects that have since been removed from the project data.
        const projects = completed
          .map((entry) => {
            return allProjects.find((project) => {
              return project.id === entry.projectId;
            });
          })
          .filter(Boolean);
        if (active) setState({ status: 'ready', projects });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, []);

  let body;
  if (state.status === 'loading') {
    body = <Spinner label="Loading your impact" />;
  } else if (state.status === 'error') {
    body = <p>We couldn&rsquo;t load your completed projects. Check your connection and try again.</p>;
  } else if (state.projects.length === 0) {
    body = (
      <p>
        You haven&rsquo;t marked any projects as done yet. Finish a project and select &ldquo;Mark as done&rdquo; to
        see the water, CO₂ and textile waste you&rsquo;ve saved. <Link to="/upload" className="text-link">Start upcycling</Link>
      </p>
    );
  } else {
    const { projects } = state;
    const totals = sumImpact(projects.map((project) => {
      return project.clothingType;
    }));
    const projectLinks = projects.map((project) => {
      return (
        <li key={project.id}>
          <Link to={`/ideas/${project.id}`}>{project.title}</Link>
        </li>
      );
    });
    body = (
      <>
        <p className="impact-intro">
          You&rsquo;ve completed <strong>{projects.length} {projects.length === 1 ? 'project' : 'projects'}</strong>.
          Together they saved an <strong>estimated</strong>:
        </p>
        <dl className="impact-stats">
          <div className="impact-stat">
            <dt>Water</dt>
            <dd>{formatNumber(totals.waterLitres)} litres</dd>
          </div>
          <div className="impact-stat">
            <dt>CO₂ emissions</dt>
            <dd>{formatNumber(totals.co2Kg)} kg</dd>
          </div>
          <div className="impact-stat">
            <dt>Textile waste kept out of landfill</dt>
            <dd>{formatNumber(totals.wasteKg)} kg</dd>
          </div>
        </dl>
        <h3>Completed projects</h3>
        <ul className="completed-list">{projectLinks}</ul>
        <p className="impact-note small muted">
          Estimates use the same figures as each project&rsquo;s impact card: a typical cotton item of that type.
        </p>
      </>
    );
  }

  return (
    <section className="card impact-card impact-summary" aria-labelledby="impact-summary-heading">
      <h2 id="impact-summary-heading">Your impact</h2>
      {body}
    </section>
  );
}
