import { useMemo, useState } from 'react';
import { renderFlannelHoodieSketch } from './flannelHoodieSketch.js';

const SPECS = {
  'classic-cut-offs': {
    label: 'Hem length',
    options: [
      { name: 'Mid-thigh', size: 229, note: 'Keep the original pockets and leave a short raw hem.' },
      { name: 'Closer to the knee', size: 289, note: 'Start with the longer cut so you have room to shorten it after a try-on.' },
    ],
  },
  'denim-leg-pouch': {
    label: 'Pouch width',
    options: [
      { name: 'Compact', size: 104, note: 'Use this proportion for small items like earbuds or keys.' },
      { name: 'Wide', size: 150, note: 'Check that your denim panel and zipper are wide enough before cutting.' },
    ],
  },
  'four-pocket-jeans-tote': {
    label: 'Handle drop',
    options: [
      { name: 'Hand carry', size: 91, note: 'Use shorter handles to carry the tote by hand.' },
      { name: 'Shoulder carry', size: 51, note: 'Leave more strap length and check the drop on your shoulder before sewing.' },
    ],
  },
  'jeans-to-denim-skirt': {
    label: 'Skirt length',
    options: [
      { name: 'Above the knee', size: 236, note: 'Leave allowance for the hem if you plan to finish the raw edge.' },
      { name: 'Knee length', size: 290, note: 'Cut for more coverage. Check that the denim insert leaves room to walk.' },
    ],
  },
  'cold-shoulder-crop': {
    label: 'Crop length',
    options: [
      { name: 'At the waist', size: 263, note: 'Keep more of the original button placket below the last full button.' },
      { name: 'Above the waist', size: 220, note: 'Try the shirt on and mark the hem before trimming. Keep the shoulder openings even.' },
    ],
  },
  'shirt-scrap-scrunchie': {
    label: 'Fabric fullness',
    options: [
      { name: 'Slim', size: 93, note: 'Use a narrower fabric strip for a smaller scrunchie.' },
      { name: 'Full', size: 122, note: 'Use a wider fabric strip for a fuller scrunchie. Check how bulky the fabric feels once gathered.' },
    ],
  },
  'sleeveless-warmup-hoodie': {
    label: 'Armhole fit',
    options: [
      { name: 'Original seam opening', size: 230, note: 'Cut on the sleeve side of the original seam so the body keeps its shape.' },
      { name: 'Roomier opening', size: 260, note: 'Try it on first and trim in small steps. Keep both openings even and the side seams intact.' },
    ],
  },
  'cropped-high-low-button-down': {
    label: 'Hem shape',
    options: [
      { name: 'Subtle high-low', size: 256, note: 'Keep a small difference between the front and back hems.' },
      { name: 'Extended back hem', size: 293, note: 'Keep extra length in back and check both side seams for a smooth transition.' },
    ],
  },
};

export function getProjectSpec(project) {
  if (project.designOptions?.length) return { label: 'Design', options: project.designOptions };
  return SPECS[project.id];
}

function renderSketch(projectId, { id, size }) {
  if (projectId === 'flannel-hoodie') return renderFlannelHoodieSketch(id);
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eef3f7';
  ctx.fillRect(0, 0, 600, 360);
  ctx.strokeStyle = '#dde7ee';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 12; x < 600; x += 24) { ctx.moveTo(x, 0); ctx.lineTo(x, 360); }
  for (let y = 12; y < 360; y += 24) { ctx.moveTo(0, y); ctx.lineTo(600, y); }
  ctx.stroke();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function trace(d, { fill, detail = false, dashed = false } = {}) {
    const path = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    ctx.strokeStyle = detail ? '#52768b' : '#203f53';
    ctx.lineWidth = detail ? 2 : 3;
    ctx.setLineDash(dashed ? [5, 6] : []);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }

  const denim = '#c4d8e5';
  const seam = { detail: true };
  const guide = { detail: true, dashed: true };
  if (projectId === 'classic-cut-offs') {
    trace(`M205 68 H395 Q407 97 411 141 L426 ${size} H317 L301 154 L282 ${size} H174 L190 141 Q193 100 205 68 Z`, { fill: denim });
    trace('M200 89 H400 M217 90 Q217 124 192 135 M383 90 Q383 124 408 135 M300 89 V153 M309 93 V126 Q309 142 300 143', seam);
    trace(`M178 ${size - 9} H283 M318 ${size - 9} H422`, guide);
    trace(`M448 73 V${size} M442 73 H454 M442 ${size} H454`, seam);
  } else if (projectId === 'denim-leg-pouch') {
    const left = 300 - size;
    const right = 300 + size;
    trace(`M${left} 119 H${right} Q${right + 7} 119 ${right + 7} 133 L${right + 2} 230 Q${right} 243 ${right - 14} 243 H${left + 14} Q${left} 243 ${left - 2} 230 L${left - 7} 133 Q${left - 7} 119 ${left} 119 Z`, { fill: denim });
    trace(`M${left + 4} 132 H${right - 4} M${right - 26} 132 L${right - 19} 147`, seam);
    trace(`M${left + 7} 147 V226 Q${left + 8} 235 ${left + 19} 235 H${right - 19} Q${right - 8} 235 ${right - 7} 226 V147`, guide);
    trace(`M${left} 268 H${right} M${left} 262 V274 M${right} 262 V274`, seam);
  } else if (projectId === 'four-pocket-jeans-tote') {
    trace(`M230 144 V${size + 32} Q230 ${size} 263 ${size} H337 Q370 ${size} 370 ${size + 32} V144 H351 V${size + 35} Q351 ${size + 18} 334 ${size + 18} H266 Q249 ${size + 18} 249 ${size + 35} V144 Z`, { fill: denim });
    trace('M188 143 H412 L396 286 H204 Z', { fill: denim });
    trace('M191 161 H409 M210 274 H390', seam);
    trace('M217 179 H285 V220 L251 236 L217 220 Z M315 179 H383 V220 L349 236 L315 220 Z', { fill: '#d7e6ef' });
    trace('M223 185 H279 V216 L251 228 L223 216 Z M321 185 H377 V216 L349 228 L321 216 Z', guide);
    trace(`M438 ${size} V143 M432 ${size} H444 M432 143 H444`, seam);
  } else if (projectId === 'jeans-to-denim-skirt') {
    trace(`M216 68 H384 Q404 104 412 147 L435 ${size} H165 L188 147 Q196 104 216 68 Z`, { fill: denim });
    trace('M205 90 H395 M217 90 Q217 124 194 136 M383 90 Q383 124 406 136 M300 90 V150', seam);
    trace(`M300 150 L265 ${size} H341 Z`, { fill: '#d7e6ef' });
    trace(`M170 ${size - 9} H430`, guide);
    trace(`M456 70 V${size} M450 70 H462 M450 ${size} H462`, seam);
  } else if (projectId === 'cold-shoulder-crop') {
    trace(`M271 73 L237 83 L207 103 L175 156 L215 176 L237 151 V${size} H363 V151 L385 176 L425 156 L393 103 L363 83 L329 73 Q300 105 271 73 Z`, { fill: '#d8e5e9' });
    trace('M274 74 L258 111 L286 109 L300 120 L314 109 L342 111 L326 74 M300 119 V' + size, seam);
    trace('M222 97 Q247 100 249 113 Q250 126 231 128 Q209 122 210 110 Z M378 97 Q353 100 351 113 Q350 126 369 128 Q391 122 390 110 Z', { fill: '#eef3f7' });
    trace(`M239 ${size - 9} H361 M444 73 V${size} M438 73 H450 M438 ${size} H450`, guide);
    for (let y = 140; y < size - 10; y += 26) trace(`M307 ${y} h1`, { detail: true });
  } else if (projectId === 'shirt-scrap-scrunchie') {
    function ring(radius, ripple) {
      return Array.from({ length: 96 }, (_, index) => {
        const angle = index * 2 * Math.PI / 96;
        const r = radius + Math.sin(angle * 13) * ripple + Math.cos(angle * 7) * ripple / 2;
        return `${index ? 'L' : 'M'}${300 + Math.cos(angle) * r} ${180 + Math.sin(angle) * r}`;
      }).join(' ') + ' Z';
    }
    trace(ring(size, 6), { fill: '#b9d8ce' });
    trace(ring(48, 4), { fill: '#eef3f7' });
    for (let i = 0; i < 18; i++) {
      const angle = i * Math.PI / 9;
      const x = 300 + Math.cos(angle) * 57;
      const y = 180 + Math.sin(angle) * 57;
      const farX = 300 + Math.cos(angle + 0.16) * (size - 10);
      const farY = 180 + Math.sin(angle + 0.16) * (size - 10);
      trace(`M${x} ${y} Q${(x + farX) / 2 - 7} ${(y + farY) / 2} ${farX} ${farY}`, seam);
    }
  } else if (projectId === 'sleeveless-warmup-hoodie') {
    const opening = size - 230;
    trace(`M264 99 Q245 101 216 119 Q${220 + opening} 165 ${234 + opening / 4} ${187 + opening / 2} L225 284 H375 L${366 - opening / 4} ${187 + opening / 2} Q${380 - opening} 165 384 119 Q355 101 336 99 Z`, { fill: '#abbfcb' });
    trace('M264 101 Q258 65 280 49 Q300 37 320 49 Q342 65 336 101 Q319 121 300 128 Q278 120 264 101 Z', { fill: '#c4d8e5' });
    trace('M272 99 Q300 112 328 99 M231 267 H369 M268 206 H332 L347 244 Q344 254 338 254 H262 Q256 254 253 244 Z', seam);
    trace(`M400 120 V${187 + opening / 2} M394 120 H406 M394 ${187 + opening / 2} H406`, guide);
  } else if (projectId === 'cropped-high-low-button-down') {
    trace(`M267 80 H333 L369 102 Q362 127 372 153 L392 ${size - 12} Q350 ${size} 300 ${size} Q250 ${size} 208 ${size - 12} L228 153 Q238 127 231 102 Z`, { fill: '#d1e0e8' });
    trace('M267 81 L257 110 L283 112 L300 123 L318 112 L343 110 L333 81 M300 123 V238', seam);
    trace(`M217 221 Q252 239 300 239 Q348 239 383 221 M412 239 V${size} M406 239 H418 M406 ${size} H418`, guide);
    for (let y = 141; y < 237; y += 24) trace(`M307 ${y} h1`, { detail: true });
  }
  return canvas.toDataURL();
}

export function ProjectSketch({ projectId, title, option, className, loading }) {
  const src = useMemo(() => renderSketch(projectId, option), [projectId, option]);
  return <img className={className} src={src} alt={`Technical sketch of ${title}, ${option.name}`} width="600" height="360" loading={loading} />;
}

export default function ProjectSpec({ projectId, title, spec, tutorialUrl }) {
  const [choice, setChoice] = useState(0);
  const option = spec.options[choice];
  return (
    <section className="design-spec project-spec-panel" aria-labelledby="project-spec-heading">
      <h2 id="project-spec-heading">Customize the spec</h2>
      <label htmlFor="project-spec-option">{spec.label}</label>
      <select id="project-spec-option" value={choice} onChange={(event) => setChoice(Number(event.target.value))}>
        {spec.options.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
      </select>
      <figure>
        <ProjectSketch projectId={projectId} title={title} option={option} className="hero-image" />
        <figcaption>Proportion sketch. Measure your garment before cutting.</figcaption>
      </figure>
      {option.flannel ? (
        <>
          <dl aria-live="polite">
            <div><dt>Flannel</dt><dd>{option.flannel}</dd></div>
            <div><dt>Hoodie</dt><dd>{option.hoodie}</dd></div>
          </dl>
          {tutorialUrl && (
            <>
              <p className="small project-spec-tutorial-note">{option.tutorialNote}</p>
              <a className="btn btn-secondary" href={option.tutorialUrl || tutorialUrl} target="_blank" rel="noopener noreferrer">
                Open Tutorial <span aria-hidden="true">↗</span>
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </>
          )}
        </>
      ) : <p className="project-spec-note" role="status">{option.note}</p>}
    </section>
  );
}
