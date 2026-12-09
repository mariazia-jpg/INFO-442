import { IMPACT_SOURCES, estimateImpact } from '../lib/impact.js';
import { yourItem } from '../lib/wording.js';

function formatNumber(value) {
  return value.toLocaleString('en-US');
}

/** #52: estimated water, CO2 and textile waste saved by upcycling this item. */
export default function ImpactCard({ clothingType }) {
  const impact = estimateImpact(clothingType);
  if (!impact) return null;

  const item = yourItem(clothingType);
  const sourceLinks = IMPACT_SOURCES.map((source) => {
    return (
      <li key={source.url}>
        <a href={source.url} target="_blank" rel="noopener noreferrer">
          {source.label}<span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </li>
    );
  });

  return (
    <section className="card impact-card" aria-labelledby="impact-heading">
      <h2 id="impact-heading">Your impact</h2>
      <p className="impact-intro">
        Upcycling {item} instead of buying a new one saves an <strong>estimated</strong>:
      </p>
      <dl className="impact-stats">
        <div className="impact-stat">
          <dt>Water</dt>
          <dd>{formatNumber(impact.waterLitres)} litres</dd>
        </div>
        <div className="impact-stat">
          <dt>CO₂ emissions</dt>
          <dd>{formatNumber(impact.co2Kg)} kg</dd>
        </div>
        <div className="impact-stat">
          <dt>Textile waste kept out of landfill</dt>
          <dd>{formatNumber(impact.wasteKg)} kg</dd>
        </div>
      </dl>
      <p className="impact-note small muted">
        Estimates for a typical cotton {impact.itemName} weighing about {formatNumber(impact.weightKg * 1000)} g, based on the water and carbon cost of making new cotton clothing.
      </p>
      <details className="impact-sources">
        <summary>Sources</summary>
        <ul>{sourceLinks}</ul>
      </details>
    </section>
  );
}
