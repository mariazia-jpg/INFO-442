import { Link } from 'react-router-dom';
import { ProjectSketch, getProjectSpec } from './ProjectSpec.jsx';
import { assetUrl } from '../services/projects.js';

export default function ProjectCard({ project }) {
  const spec = getProjectSpec(project.id);
  return (
    <li className="card project-card">
      <div className="project-card-media">
        {spec ? (
          <ProjectSketch projectId={project.id} title={project.title} option={spec.options[0]} loading="lazy" />
        ) : (
          <img src={assetUrl(project.image)} alt={`Example result for ${project.title}`} width="600" height="400" loading="lazy" />
        )}
        <span className="project-image-caption">{spec ? 'Adjustable design spec' : 'Example result'}</span>
      </div>
      <div className="project-card-body">
        <h2>{project.title}</h2>
        <p>{project.description}</p>
        <ul className="tags" aria-label="Difficulty and time">
          <li>{project.difficulty}</li>
          <li>{project.estimatedTime}</li>
        </ul>
        {project.startingGarment && <p className="project-starting-item">Start with: {project.startingGarment}</p>}
        <p className="tools"><span className="muted">Tools:</span> {project.requiredTools.join(', ')}</p>
        <Link to={`/ideas/${project.id}`} className="btn btn-secondary">
          View Project<span className="visually-hidden">: {project.title}</span>
        </Link>
      </div>
    </li>
  );
}
