import React, { useState, useEffect } from 'react';
import { Project, Sprint, SprintStatus } from '../../api';
import { X, Milestone } from 'lucide-react';

interface SprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  defaultProjectId: number | null;
  editingSprint: Sprint | null;
  onSave: (data: {
    projectId: number;
    name: string;
    goal: string;
    startDate: string;
    endDate: string;
    status: SprintStatus;
  }) => Promise<void>;
}

export const SprintModal: React.FC<SprintModalProps> = ({
  isOpen,
  onClose,
  projects,
  defaultProjectId,
  editingSprint,
  onSave,
}) => {
  const [projectId, setProjectId] = useState<number | ''>('');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<SprintStatus>('PLANNED');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSprint) {
      setProjectId(editingSprint.projectId);
      setName(editingSprint.name);
      setGoal(editingSprint.goal || '');
      setStartDate(editingSprint.startDate ? editingSprint.startDate.split('T')[0] : '');
      setEndDate(editingSprint.endDate ? editingSprint.endDate.split('T')[0] : '');
      setStatus(editingSprint.status);
    } else {
      const initialProj = defaultProjectId || (projects.length > 0 ? projects[0].id : '');
      setProjectId(initialProj);
      setName('');
      setGoal('');
      const today = new Date();
      const twoWeeks = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
      setStartDate(today.toISOString().split('T')[0]);
      setEndDate(twoWeeks.toISOString().split('T')[0]);
      setStatus('PLANNED');
    }
  }, [isOpen, editingSprint, defaultProjectId, projects]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !name.trim()) return;
    setSubmitting(true);
    try {
      await onSave({
        projectId: Number(projectId),
        name,
        goal,
        startDate,
        endDate,
        status,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Milestone size={18} color="#6366f1" />
            <h3 className="modal-title">
              {editingSprint ? `Edytuj sprint: ${editingSprint.name}` : 'Nowy sprint'}
            </h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {!editingSprint && (
              <div className="form-field">
                <label>Projekt *</label>
                <select
                  className="form-input"
                  value={projectId}
                  onChange={(e) => setProjectId(Number(e.target.value))}
                  required
                >
                  <option value="" disabled>
                    Wybierz projekt...
                  </option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label>Nazwa sprintu *</label>
              <input
                type="text"
                className="form-input"
                placeholder="np. Sprint 1 — MVP Autoryzacji"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-field">
              <label>Cel sprintu (opcjonalnie)</label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="Co zespół chce osiągnąć w tej iteracji?"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label>Data rozpoczęcia</label>
                <input
                  type="date"
                  className="form-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>Data zakończenia</label>
                <input
                  type="date"
                  className="form-input"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label>Status</label>
              <select
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as SprintStatus)}
              >
                <option value="PLANNED">Planowany</option>
                <option value="ACTIVE">Aktywny</option>
                <option value="COMPLETED">Zakończony</option>
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Anuluj
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || !name.trim() || !projectId}
            >
              {submitting ? 'Zapisywanie...' : editingSprint ? 'Zapisz zmiany' : 'Utwórz sprint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
