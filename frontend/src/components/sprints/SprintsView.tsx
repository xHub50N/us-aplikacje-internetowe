import React, { useState, useMemo } from 'react';
import { Project, Sprint, SprintStatus, Task, api } from '../../api';
import { Avatar } from '../common/Avatar';
import {
  Milestone,
  Plus,
  Play,
  CheckCircle2,
  Pencil,
  Trash2,
  Calendar,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  Kanban,
  X,
  ListPlus,
  Loader2,
} from 'lucide-react';

interface SprintsViewProps {
  sprints: Sprint[];
  loading: boolean;
  projects: Project[];
  selectedProjectId: number | null;
  onSelectProject: (id: number | null) => void;
  isViewer: boolean;
  onCreateSprint: () => void;
  onEditSprint: (sprint: Sprint) => void;
  onStartSprint: (sprint: Sprint) => void;
  onCompleteSprint: (sprint: Sprint) => void;
  onDeleteSprint: (sprint: Sprint) => void;
  onOpenSprintInKanban: (sprint: Sprint) => void;
  onOpenTaskById: (taskId: number) => void;
  onToggleSprintTask: (taskId: number, currentCompleted: boolean) => void;
  onRemoveTaskFromSprint: (taskId: number) => void;
  onAssignTaskToSprint: (taskId: number, sprintId: number) => void;
}

const STATUS_META: Record<
  SprintStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  ACTIVE: {
    label: 'Aktywny',
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.35)',
  },
  PLANNED: {
    label: 'Planowany',
    color: '#60a5fa',
    bg: 'rgba(59, 130, 246, 0.12)',
    border: 'rgba(59, 130, 246, 0.35)',
  },
  COMPLETED: {
    label: 'Zakończony',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.3)',
  },
};

function formatShortDate(dateStr?: string | null) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getDaysInfo(endDate?: string | null, status?: SprintStatus) {
  if (!endDate || status === 'COMPLETED') return null;
  const now = new Date();
  const end = new Date(endDate);
  const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { text: `Po terminie (${Math.abs(diffDays)} dni)`, isOverdue: true };
  }
  if (diffDays === 0) {
    return { text: 'Kończy się dzisiaj', isOverdue: false };
  }
  return { text: `Pozostało ${diffDays} dni`, isOverdue: false };
}

export const SprintsView: React.FC<SprintsViewProps> = ({
  sprints,
  loading,
  projects,
  selectedProjectId,
  onSelectProject,
  isViewer,
  onCreateSprint,
  onEditSprint,
  onStartSprint,
  onCompleteSprint,
  onDeleteSprint,
  onOpenSprintInKanban,
  onOpenTaskById,
  onToggleSprintTask,
  onRemoveTaskFromSprint,
  onAssignTaskToSprint,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | SprintStatus>('ALL');
  const [expandedSprintIds, setExpandedSprintIds] = useState<Record<number, boolean>>({});
  const [addingToSprintId, setAddingToSprintId] = useState<number | null>(null);
  const [backlogTasks, setBacklogTasks] = useState<Task[]>([]);
  const [loadingBacklog, setLoadingBacklog] = useState(false);

  const filteredSprints = useMemo(() => {
    if (statusFilter === 'ALL') return sprints;
    return sprints.filter((s) => s.status === statusFilter);
  }, [sprints, statusFilter]);

  const counts = useMemo(() => {
    const active = sprints.filter((s) => s.status === 'ACTIVE').length;
    const planned = sprints.filter((s) => s.status === 'PLANNED').length;
    const completed = sprints.filter((s) => s.status === 'COMPLETED').length;
    return { active, planned, completed, total: sprints.length };
  }, [sprints]);

  const toggleExpand = (sprintId: number) => {
    setExpandedSprintIds((prev) => ({ ...prev, [sprintId]: !prev[sprintId] }));
  };

  const handleOpenBacklogPicker = async (sprint: Sprint) => {
    if (addingToSprintId === sprint.id) {
      setAddingToSprintId(null);
      return;
    }
    setAddingToSprintId(sprint.id);
    setLoadingBacklog(true);
    try {
      const res = await api.tasks.getAll({
        projectId: sprint.projectId,
        sprintId: 'none',
        limit: 50,
      });
      setBacklogTasks(res.items);
    } catch {
      setBacklogTasks([]);
    } finally {
      setLoadingBacklog(false);
    }
  };

  const handlePickBacklogTask = async (taskId: number, sprintId: number) => {
    await onAssignTaskToSprint(taskId, sprintId);
    setBacklogTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Nagłówek sekcji */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '20px 24px',
          backgroundColor: 'var(--bg-panel)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <Milestone size={20} color="#6366f1" />
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
              Sprinty i planowanie iteracji
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
            Planuj iteracje, przypisuj zadania z backlogu i monitoruj postęp realizacji zespołu.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              gap: '8px',
              padding: '6px 12px',
              backgroundColor: '#0b1120',
              borderRadius: '8px',
              border: '1px solid #1e293b',
              fontSize: '12px',
            }}
          >
            <span style={{ color: '#34d399', fontWeight: 600 }}>Aktywne: {counts.active}</span>
            <span style={{ color: '#475569' }}>•</span>
            <span style={{ color: '#60a5fa', fontWeight: 600 }}>Planowane: {counts.planned}</span>
            <span style={{ color: '#475569' }}>•</span>
            <span style={{ color: '#94a3b8', fontWeight: 600 }}>Zakończone: {counts.completed}</span>
          </div>

          {!isViewer && projects.length > 0 && (
            <button type="button" className="btn-primary" onClick={onCreateSprint}>
              <Plus size={15} style={{ marginRight: '5px' }} />
              Nowy sprint
            </button>
          )}
        </div>
      </div>

      {/* Pasek filtrów */}
      <div className="toolbar-container" style={{ marginBottom: 0 }}>
        <div className="toolbar-row">
          <div className="toolbar-group-left">
            <select
              className="filter-dropdown-select"
              value={selectedProjectId || ''}
              onChange={(e) => onSelectProject(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Wszystkie projekty</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  📁 {p.name}
                </option>
              ))}
            </select>

            <div className="status-pills-wrap">
              {(
                [
                  { id: 'ALL', label: `Wszystkie (${counts.total})` },
                  { id: 'ACTIVE', label: `Aktywne (${counts.active})` },
                  { id: 'PLANNED', label: `Planowane (${counts.planned})` },
                  { id: 'COMPLETED', label: `Zakończone (${counts.completed})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`status-pill ${statusFilter === pill.id ? 'active' : ''}`}
                  onClick={() => setStatusFilter(pill.id)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Lista sprintów */}
      {loading ? (
        <div
          style={{
            padding: '48px',
            textAlign: 'center',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
          }}
        >
          <Loader2 size={18} className="animate-spin" />
          Ładowanie sprintów...
        </div>
      ) : filteredSprints.length === 0 ? (
        <div
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            backgroundColor: 'var(--bg-panel)',
            border: '1px dashed var(--border-muted)',
            borderRadius: 'var(--radius-lg)',
            color: '#94a3b8',
          }}
        >
          <Milestone size={36} color="#475569" style={{ marginBottom: '12px' }} />
          <div style={{ fontSize: '15px', fontWeight: 600, color: '#e2e8f0', marginBottom: '6px' }}>
            Brak sprintów w tym widoku
          </div>
          <div style={{ fontSize: '13px', marginBottom: '16px' }}>
            Utwórz pierwszy sprint, aby zgrupować zadania w iteracje i śledzić ich realizację.
          </div>
          {!isViewer && projects.length > 0 && (
            <button type="button" className="btn-primary" onClick={onCreateSprint}>
              <Plus size={14} style={{ marginRight: '5px' }} /> Utwórz pierwszy sprint
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {filteredSprints.map((sprint) => {
            const meta = STATUS_META[sprint.status];
            const isExpanded = expandedSprintIds[sprint.id] ?? sprint.status === 'ACTIVE';
            const daysInfo = getDaysInfo(sprint.endDate, sprint.status);
            const startLabel = formatShortDate(sprint.startDate);
            const endLabel = formatShortDate(sprint.endDate);

            return (
              <div
                key={sprint.id}
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  border:
                    sprint.status === 'ACTIVE'
                      ? '1px solid rgba(99, 102, 241, 0.4)'
                      : '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  overflow: 'hidden',
                }}
              >
                {/* Górna część karty sprintu */}
                <div style={{ padding: '18px 20px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                          marginBottom: '6px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleExpand(sprint.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title={isExpanded ? 'Zwiń zadania' : 'Rozwiń zadania'}
                        >
                          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                        <h3
                          style={{
                            margin: 0,
                            fontSize: '16px',
                            fontWeight: 700,
                            color: '#f8fafc',
                            cursor: 'pointer',
                          }}
                          onClick={() => toggleExpand(sprint.id)}
                        >
                          {sprint.name}
                        </h3>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            color: meta.color,
                            backgroundColor: meta.bg,
                            border: `1px solid ${meta.border}`,
                          }}
                        >
                          {meta.label}
                        </span>
                        {sprint.project && (
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#94a3b8',
                              backgroundColor: '#0b1120',
                              border: '1px solid #1e293b',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <FolderKanban size={11} />
                            {sprint.project.name}
                          </span>
                        )}
                      </div>

                      {sprint.goal && (
                        <p
                          style={{
                            margin: '0 0 10px 26px',
                            fontSize: '13px',
                            color: '#cbd5e1',
                            lineHeight: 1.45,
                          }}
                        >
                          {sprint.goal}
                        </p>
                      )}

                      {/* Metadane dat */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '14px',
                          marginLeft: '26px',
                          fontSize: '12px',
                          color: '#94a3b8',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Calendar size={13} />
                          {startLabel || endLabel
                            ? `${startLabel || '—'} → ${endLabel || '—'}`
                            : 'Brak określonych dat'}
                        </span>
                        {daysInfo && (
                          <span
                            style={{
                              color: daysInfo.isOverdue ? '#f87171' : '#818cf8',
                              fontWeight: 600,
                            }}
                          >
                            {daysInfo.text}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Akcje sprintu */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        onClick={() => onOpenSprintInKanban(sprint)}
                        title="Otwórz zadania tego sprintu na tablicy Kanban"
                      >
                        <Kanban size={13} /> Tablica
                      </button>

                      {!isViewer && sprint.status === 'PLANNED' && (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                          onClick={() => onStartSprint(sprint)}
                        >
                          <Play size={13} /> Rozpocznij
                        </button>
                      )}

                      {!isViewer && sprint.status === 'ACTIVE' && (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{
                            padding: '6px 10px',
                            fontSize: '12px',
                            backgroundColor: '#10b981',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                          onClick={() => onCompleteSprint(sprint)}
                        >
                          <CheckCircle2 size={13} /> Zakończ
                        </button>
                      )}

                      {!isViewer && (
                        <>
                          <button
                            type="button"
                            className="table-action-btn"
                            onClick={() => onEditSprint(sprint)}
                            title="Edytuj sprint"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="table-action-btn danger"
                            onClick={() => onDeleteSprint(sprint)}
                            title="Usuń sprint"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Pasek postępu */}
                  <div style={{ marginTop: '14px', marginLeft: '26px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        marginBottom: '6px',
                      }}
                    >
                      <span style={{ color: '#94a3b8' }}>
                        Postęp zadań:{' '}
                        <strong style={{ color: '#f8fafc' }}>
                          {sprint.stats.completedTasks} / {sprint.stats.totalTasks}
                        </strong>{' '}
                        ukończonych
                      </span>
                      <span style={{ fontWeight: 700, color: '#818cf8' }}>
                        {sprint.stats.completionRate}%
                      </span>
                    </div>
                    <div
                      style={{
                        height: '7px',
                        width: '100%',
                        backgroundColor: '#0b1120',
                        borderRadius: '999px',
                        overflow: 'hidden',
                        border: '1px solid #1e293b',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${sprint.stats.completionRate}%`,
                          background:
                            sprint.stats.completionRate === 100
                              ? 'linear-gradient(90deg, #10b981, #34d399)'
                              : 'linear-gradient(90deg, #6366f1, #3b82f6)',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Rozwinięta lista zadań sprintu */}
                {isExpanded && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      backgroundColor: '#0b1120',
                      padding: '12px 20px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '10px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: '#64748b',
                          letterSpacing: '0.05em',
                        }}
                      >
                        Zadania w sprincie ({sprint.tasks.length})
                      </span>

                      {!isViewer && sprint.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{
                            padding: '4px 10px',
                            fontSize: '11px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                          onClick={() => handleOpenBacklogPicker(sprint)}
                        >
                          <ListPlus size={13} />
                          {addingToSprintId === sprint.id ? 'Zamknij backlog' : 'Dodaj z backlogu'}
                        </button>
                      )}
                    </div>

                    {/* Picker zadań z backlogu */}
                    {addingToSprintId === sprint.id && (
                      <div
                        style={{
                          marginBottom: '12px',
                          padding: '10px 12px',
                          backgroundColor: '#111827',
                          border: '1px solid #334155',
                          borderRadius: '8px',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#94a3b8',
                            marginBottom: '8px',
                          }}
                        >
                          Wybierz zadania z backlogu projektu "{sprint.project?.name}":
                        </div>
                        {loadingBacklog ? (
                          <div style={{ fontSize: '12px', color: '#64748b', padding: '6px 0' }}>
                            Ładowanie backlogu...
                          </div>
                        ) : backlogTasks.length === 0 ? (
                          <div style={{ fontSize: '12px', color: '#64748b', padding: '6px 0' }}>
                            Brak nieprzypisanych zadań w backlogu tego projektu.
                          </div>
                        ) : (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                              maxHeight: '180px',
                              overflowY: 'auto',
                            }}
                          >
                            {backlogTasks.map((bt) => (
                              <div
                                key={bt.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '6px 10px',
                                  backgroundColor: '#0b1120',
                                  borderRadius: '6px',
                                  border: '1px solid #1e293b',
                                }}
                              >
                                <span style={{ fontSize: '12px', color: '#e2e8f0' }}>
                                  <strong style={{ color: '#64748b', marginRight: '6px' }}>
                                    #TSK-{bt.id}
                                  </strong>
                                  {bt.title}
                                </span>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  style={{ padding: '3px 8px', fontSize: '11px' }}
                                  onClick={() => handlePickBacklogTask(bt.id, sprint.id)}
                                >
                                  + Dodaj
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Zadania przypisane do sprintu */}
                    {sprint.tasks.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#64748b', padding: '10px 0' }}>
                        Brak zadań w tym sprincie. Możesz dodać zadania z backlogu lub przypisać je podczas tworzenia/edycji zadania.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {sprint.tasks.map((task) => (
                          <div
                            key={task.id}
                            onClick={() => onOpenTaskById(task.id)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              padding: '8px 12px',
                              backgroundColor: '#111827',
                              border: '1px solid #1e293b',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              opacity: task.completed ? 0.65 : 1,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                overflow: 'hidden',
                                flex: 1,
                              }}
                            >
                              <input
                                type="checkbox"
                                className="custom-task-checkbox"
                                checked={task.completed}
                                disabled={isViewer}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => onToggleSprintTask(task.id, task.completed)}
                              />
                              <span
                                style={{
                                  fontSize: '11px',
                                  color: '#64748b',
                                  fontFamily: 'monospace',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                #TSK-{task.id}
                              </span>
                              <span
                                style={{
                                  fontSize: '13px',
                                  fontWeight: 500,
                                  color: '#f8fafc',
                                  textDecoration: task.completed ? 'line-through' : 'none',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {task.title}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>
                                {task.priority === 'HIGH'
                                  ? 'Wysoki'
                                  : task.priority === 'MEDIUM'
                                  ? 'Średni'
                                  : 'Niski'}
                              </span>

                              {task.assignedTo && (
                                <span
                                  title={task.assignedTo.name}
                                  style={{ display: 'inline-flex', alignItems: 'center' }}
                                >
                                  <Avatar user={task.assignedTo} size={22} />
                                </span>
                              )}

                              {!isViewer && (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRemoveTaskFromSprint(task.id);
                                  }}
                                  title="Przenieś zadanie do backlogu (odepnij ze sprintu)"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
