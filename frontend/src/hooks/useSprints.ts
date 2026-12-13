import { useState, useCallback } from 'react';
import { api, Sprint, SprintStatus } from '../api';
import { ConfirmDialogConfig } from '../types';

export function useSprints(
  selectedProjectId: number | null,
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void,
  setConfirmDialog: (config: ConfirmDialogConfig | null) => void,
  onSprintsChanged?: () => Promise<void>
) {
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loadingSprints, setLoadingSprints] = useState(false);

  // Modal state
  const [isSprintModalOpen, setIsSprintModalOpen] = useState(false);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);

  const loadSprints = useCallback(async () => {
    setLoadingSprints(true);
    try {
      const data = await api.sprints.getAll(
        selectedProjectId !== null ? { projectId: selectedProjectId } : undefined
      );
      setSprints(data);
    } catch (err: any) {
      showToast(err.message || 'Błąd ładowania sprintów', 'error');
    } finally {
      setLoadingSprints(false);
    }
  }, [selectedProjectId, showToast]);

  const handleOpenCreateSprint = () => {
    setEditingSprint(null);
    setIsSprintModalOpen(true);
  };

  const handleOpenEditSprint = (sprint: Sprint) => {
    setEditingSprint(sprint);
    setIsSprintModalOpen(true);
  };

  const handleSaveSprint = async (data: {
    projectId: number;
    name: string;
    goal: string;
    startDate: string;
    endDate: string;
    status: SprintStatus;
  }) => {
    try {
      const payload = {
        name: data.name.trim(),
        goal: data.goal.trim() || null,
        startDate: data.startDate ? new Date(data.startDate).toISOString() : null,
        endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
        status: data.status,
      };

      if (editingSprint) {
        await api.sprints.update(editingSprint.projectId, editingSprint.id, payload);
        showToast(`Sprint "${payload.name}" został zaktualizowany`, 'success');
      } else {
        await api.sprints.create(data.projectId, payload);
        showToast(`Sprint "${payload.name}" został utworzony`, 'success');
      }

      setIsSprintModalOpen(false);
      setEditingSprint(null);
      await loadSprints();
      if (onSprintsChanged) await onSprintsChanged();
    } catch (err: any) {
      showToast(err.message || 'Błąd zapisu sprintu', 'error');
    }
  };

  const handleStartSprint = async (sprint: Sprint) => {
    try {
      await api.sprints.update(sprint.projectId, sprint.id, { status: 'ACTIVE' });
      showToast(`Sprint "${sprint.name}" został rozpoczęty`, 'success');
      await loadSprints();
      if (onSprintsChanged) await onSprintsChanged();
    } catch (err: any) {
      showToast(err.message || 'Nie udało się rozpocząć sprintu', 'error');
    }
  };

  const handleCompleteSprint = (sprint: Sprint) => {
    const incompleteCount = sprint.stats.activeTasks;
    const message =
      incompleteCount > 0
        ? `Sprint "${sprint.name}" ma jeszcze ${incompleteCount} nieukończonych zadań. Zakończenie przeniesie otwarte zadania z powrotem do backlogu.`
        : `Czy na pewno chcesz oznaczyć sprint "${sprint.name}" jako zakończony?`;

    setConfirmDialog({
      title: 'Zakończ sprint',
      message,
      confirmLabel: incompleteCount > 0 ? 'Zakończ i przenieś otwarte do backlogu' : 'Zakończ sprint',
      isDanger: false,
      onConfirm: async () => {
        try {
          await api.sprints.update(sprint.projectId, sprint.id, {
            status: 'COMPLETED',
            moveIncompleteToBacklog: incompleteCount > 0,
          });
          showToast(`Sprint "${sprint.name}" został zakończony`, 'success');
          await loadSprints();
          if (onSprintsChanged) await onSprintsChanged();
        } catch (err: any) {
          showToast(err.message || 'Błąd zamykania sprintu', 'error');
        }
      },
    });
  };

  const handleDeleteSprint = (sprint: Sprint) => {
    setConfirmDialog({
      title: 'Usuń sprint',
      message: `Czy na pewno chcesz usunąć sprint "${sprint.name}"? Przypisane do niego zadania pozostaną w projekcie (trafią do backlogu).`,
      confirmLabel: 'Usuń sprint',
      isDanger: true,
      onConfirm: async () => {
        try {
          await api.sprints.delete(sprint.projectId, sprint.id);
          showToast(`Sprint "${sprint.name}" został usunięty`, 'info');
          await loadSprints();
          if (onSprintsChanged) await onSprintsChanged();
        } catch (err: any) {
          showToast(err.message || 'Błąd usuwania sprintu', 'error');
        }
      },
    });
  };

  const handleRemoveTaskFromSprint = async (taskId: number) => {
    try {
      await api.tasks.update(taskId, { sprintId: null });
      showToast('Zadanie przeniesione do backlogu', 'info');
      await loadSprints();
      if (onSprintsChanged) await onSprintsChanged();
    } catch (err: any) {
      showToast(err.message || 'Błąd odpinania zadania od sprintu', 'error');
    }
  };

  const handleAssignTaskToSprint = async (taskId: number, sprintId: number) => {
    try {
      await api.tasks.update(taskId, { sprintId });
      showToast('Zadanie dodane do sprintu', 'success');
      await loadSprints();
      if (onSprintsChanged) await onSprintsChanged();
    } catch (err: any) {
      showToast(err.message || 'Błąd przypisywania zadania do sprintu', 'error');
    }
  };

  return {
    sprints,
    loadingSprints,
    loadSprints,
    isSprintModalOpen,
    setIsSprintModalOpen,
    editingSprint,
    handleOpenCreateSprint,
    handleOpenEditSprint,
    handleSaveSprint,
    handleStartSprint,
    handleCompleteSprint,
    handleDeleteSprint,
    handleRemoveTaskFromSprint,
    handleAssignTaskToSprint,
  };
}
