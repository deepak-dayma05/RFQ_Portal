import type { Department } from '@rfq-portal/shared';

interface Props {
  departments: Department[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const TIER_LABELS: Record<string, string> = {
  federal:   'Federal (18% off)',
  state:     'State (12% off)',
  municipal: 'Municipal (7% off)',
};

export default function DepartmentSelector({ departments, selectedId, onSelect }: Props) {
  return (
    <div className="section-card">
      <div className="section-header">
        <div className="section-icon">🏛️</div>
        <div>
          <div className="section-title">Select Department</div>
          <div className="section-subtitle">Choose your fire department to apply contract pricing</div>
        </div>
      </div>
      <div className="dept-grid">
        {departments.map(dept => (
          <button
            key={dept.id}
            id={`dept-card-${dept.id}`}
            className={`dept-card${selectedId === dept.id ? ' selected' : ''}`}
            onClick={() => onSelect(dept.id)}
            aria-pressed={selectedId === dept.id}
          >
            <div className="dept-card-body">
              <div className="dept-name">{dept.name}</div>
              <div className="dept-meta">
                <span className={`badge badge-tier-${dept.contractTier}`}>
                  {TIER_LABELS[dept.contractTier]}
                </span>
                <span className="badge badge-state">📍 {dept.state}</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
