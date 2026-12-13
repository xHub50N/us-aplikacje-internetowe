import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import { ToastContainer } from './components/common/ToastContainer';
import { ConfirmDialog } from './components/modals/ConfirmDialog';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { TaskStatsHeader } from './components/tasks/TaskStatsHeader';
import { TaskFilterBar } from './components/tasks/TaskFilterBar';
import { TaskBacklogTable } from './components/tasks/TaskBacklogTable';
import { KanbanBoard } from './components/tasks/KanbanBoard';
import { CalendarView } from './components/tasks/CalendarView';
import { TaskPaginationFooter } from './components/tasks/TaskPaginationFooter';
import { QuickTaskModal } from './components/modals/QuickTaskModal';
import { EditTaskModal } from './components/modals/EditTaskModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { ProjectMembersModal } from './components/modals/ProjectMembersModal';
import { UserSettingsModal } from './components/modals/UserSettingsModal';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { SprintModal } from './components/modals/SprintModal';
import { SprintsView } from './components/sprints/SprintsView';
import { NotificationDropdown } from './components/notifications/NotificationDropdown';
import { createEventSource, api } from './api';

import { useToast } from './hooks/useToast';
import { useAuth } from './hooks/useAuth';
import { useProjects } from './hooks/useProjects';
import { useTasks } from './hooks/useTasks';
import { useNotifications } from './hooks/useNotifications';
import { useSprints } from './hooks/useSprints';

export function App() {
  const { toasts, showToast, removeToast, confirmDialog, setConfirmDialog } = useToast();
  const { user, setUser, loadingUser, handleLogout } = useAuth(showToast);

  // Layout & Navigation State
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState<
    'dashboard' | 'tasks' | 'sprints' | 'kanban' | 'calendar' | 'reports' | 'settings'
  >('tasks');
  const [activeView, setActiveView] = useState<'list' | 'kanban' | 'calendar'>('list');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Globalny skrót klawiszowy ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Projects domain hook
  const projectsHook = useProjects(user, showToast, setConfirmDialog);

  // Tasks domain hook
  const tasksHook = useTasks(projectsHook.selectedProjectId, showToast, setConfirmDialog);

  // Notifications domain hook
  const notificationsHook = useNotifications(showToast);

  const { loadProjects, projects, setIsNewProjectModalOpen, setEditingProject, setIsMembersModalOpen } = projectsHook;
  const { loadTasks, newTaskProjectId, setNewTaskProjectId, setIsQuickTaskModalOpen, setEditingTask } = tasksHook;
  const { loadNotifications, handleIncomingNotification } = notificationsHook;

  // Sprints domain hook
  const sprintsHook = useSprints(
    projectsHook.selectedProjectId,
    showToast,
    setConfirmDialog,
    async () => {
      await Promise.all([loadProjects(), loadTasks()]);
    }
  );
  const { loadSprints } = sprintsHook;

  // When user is authenticated, load data
  useEffect(() => {
    if (user) {
      loadProjects();
      loadNotifications();
    }
  }, [user, loadProjects, loadNotifications]);

  useEffect(() => {
    if (user) {
      loadTasks();
      loadSprints();
    }
  }, [user, loadTasks, loadSprints]);

  // If projects load and no default project is set in quick task modal, initialize it
  useEffect(() => {
    if (projects.length > 0 && newTaskProjectId === '') {
      setNewTaskProjectId(projects[0].id);
    }
  }, [projects, newTaskProjectId, setNewTaskProjectId]);

  // Sync action (Refresh button)
  const handleRefresh = async () => {
    setIsSyncing(true);
    await Promise.all([loadProjects(), loadTasks()]);
    setTimeout(() => setIsSyncing(false), 500);
    showToast('Dane zostały zsynchronizowane', 'info');
  };

  // Nasłuchiwanie aktualizacji w czasie rzeczywistym przez SSE (Server-Sent Events)
  useEffect(() => {
    if (!user) return;

    const es = createEventSource();
    if (!es) return;

    const onTaskEvent = () => {
      loadTasks();
      loadSprints();
    };

    const onProjectEvent = () => {
      loadProjects();
      loadSprints();
    };

    const onSprintEvent = () => {
      loadSprints();
      loadProjects();
    };

    const onNotificationNew = (event: MessageEvent) => {
      try {
        const notif = JSON.parse(event.data);
        handleIncomingNotification(notif);
      } catch (err) {
        console.error('Błąd parsowania SSE notification:new', err);
      }
    };

    es.addEventListener('task:created', onTaskEvent);
    es.addEventListener('task:updated', onTaskEvent);
    es.addEventListener('task:deleted', onTaskEvent);
    es.addEventListener('comment:created', onTaskEvent);
    es.addEventListener('comment:deleted', onTaskEvent);
    es.addEventListener('project:updated', onProjectEvent);
    es.addEventListener('project:members_updated', onProjectEvent);
    es.addEventListener('project:deleted', onProjectEvent);
    es.addEventListener('sprint:created', onSprintEvent);
    es.addEventListener('sprint:updated', onSprintEvent);
    es.addEventListener('sprint:deleted', onSprintEvent);
    es.addEventListener('notification:new', onNotificationNew);

    return () => {
      es.close();
    };
  }, [user, loadTasks, loadProjects, loadSprints, handleIncomingNotification]);

  // Keyboard shortcut listener (Cmd+K / Ctrl+K and Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setIsQuickTaskModalOpen(false);
        setIsNewProjectModalOpen(false);
        setEditingProject(null);
        setEditingTask(null);
        setIsMembersModalOpen(false);
        setIsSettingsModalOpen(false);
        setConfirmDialog(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setIsQuickTaskModalOpen, setIsNewProjectModalOpen, setEditingProject, setEditingTask, setIsMembersModalOpen, setConfirmDialog]);

  // Ekran ładowania aplikacji
  if (loadingUser) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p style={{ color: '#94a3b8', fontSize: '13px' }}>Ładowanie aplikacji...</p>
      </div>
    );
  }

  // Ekran Autoryzacji (Logowanie / Rejestracja / Reset hasła)
  if (!user) {
    return (
      <>
        <ToastContainer toasts={toasts} onRemoveToast={removeToast} />
        <AuthScreen onAuthSuccess={setUser} showToast={showToast} />
      </>
    );
  }

  // Wyliczanie dostępnych przypisań, tagów oraz sprintów
  const quickTaskProject = projectsHook.projects.find(
    (p) => p.id === Number(tasksHook.newTaskProjectId)
  );
  const availableAssignees = quickTaskProject?.members || [];
  const quickTaskAvailableTags = quickTaskProject?.tags || [];
  const quickTaskAvailableSprints = quickTaskProject?.sprints || [];

  const editTaskSelectedProject = projectsHook.projects.find(
    (p) => p.id === Number(tasksHook.editTaskProjectId)
  );
  const editTaskAvailableAssignees = editTaskSelectedProject?.members || [];
  const editTaskAvailableTags = editTaskSelectedProject?.tags || [];
  const editTaskAvailableSprints = editTaskSelectedProject?.sprints || [];

  const filterAvailableTags = projectsHook.selectedProjectId
    ? projectsHook.activeProject?.tags || []
    : Array.from(
        new Map(
          projectsHook.projects
            .flatMap((p) => p.tags || [])
            .map((t) => [t.id, t])
        ).values()
      );

  const filterAvailableSprints = projectsHook.selectedProjectId
    ? projectsHook.activeProject?.sprints || []
    : Array.from(
        new Map(
          projectsHook.projects
            .flatMap((p) => p.sprints || [])
            .map((s) => [s.id, s])
        ).values()
      );

  const openTaskById = async (taskId: number) => {
    const existing = tasksHook.tasks.find((t) => t.id === taskId);
    if (existing) {
      tasksHook.handleOpenEditTask(existing);
    } else {
      try {
        const fetched = await api.tasks.getById(taskId);
        tasksHook.handleOpenEditTask(fetched);
      } catch (err: any) {
        showToast(err.message || 'Nie udało się pobrać zadania', 'error');
      }
    }
  };

  return (
    <div className="app-shell app-layout">
      <ToastContainer toasts={toasts} onRemoveToast={removeToast} />

      <Sidebar
        user={user}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        setActiveView={setActiveView}
        totalTasks={tasksHook.totalTasks}
        projects={projectsHook.projects}
        selectedProjectId={projectsHook.selectedProjectId}
        onSelectProject={projectsHook.setSelectedProjectId}
        onOpenNewProject={() => {
          projectsHook.setNewProjectName('');
          projectsHook.setNewProjectDesc('');
          projectsHook.setIsNewProjectModalOpen(true);
        }}
        onOpenEditProject={projectsHook.handleOpenEditProject}
        onOpenMembersModal={projectsHook.handleOpenMembersModal}
        onDeleteProject={projectsHook.handleDeleteProject}
        onLogout={handleLogout}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
      />

      <div className="app-main">
        <TopNav
          activeProject={projectsHook.activeProject}
          searchQuery={tasksHook.searchQuery}
          onSearchChange={tasksHook.setSearchQuery}
          onQuickTaskOpen={() => tasksHook.setIsQuickTaskModalOpen(true)}
          onSelectAllProjects={() => projectsHook.setSelectedProjectId(null)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          unreadNotificationsCount={notificationsHook.unreadCount}
          onToggleNotifications={() =>
            notificationsHook.setIsDropdownOpen(!notificationsHook.isDropdownOpen)
          }
          notificationDropdownNode={
            <NotificationDropdown
              isOpen={notificationsHook.isDropdownOpen}
              onClose={() => notificationsHook.setIsDropdownOpen(false)}
              notifications={notificationsHook.notifications}
              unreadCount={notificationsHook.unreadCount}
              onMarkAsRead={notificationsHook.handleMarkAsRead}
              onMarkAllAsRead={notificationsHook.handleMarkAllAsRead}
              onDeleteNotification={notificationsHook.handleDeleteNotification}
              onOpenTaskById={async (taskId) => {
                const existing = tasksHook.tasks.find((t) => t.id === taskId);
                if (existing) {
                  tasksHook.handleOpenEditTask(existing);
                } else {
                  try {
                    const fetched = await api.tasks.getById(taskId);
                    tasksHook.handleOpenEditTask(fetched);
                  } catch (err: any) {
                    showToast(err.message || 'Nie udało się pobrać zadania', 'error');
                  }
                }
              }}
              onSelectProjectById={(projId) => projectsHook.setSelectedProjectId(projId)}
            />
          }
          searchInputRef={searchInputRef}
          showToast={showToast}
          isViewer={projectsHook.isViewerOfActiveProject}
        />

        <main className="workspace-content app-workspace">
          {activeNav === 'sprints' ? (
            <SprintsView
              sprints={sprintsHook.sprints}
              loading={sprintsHook.loadingSprints}
              projects={projectsHook.projects}
              selectedProjectId={projectsHook.selectedProjectId}
              onSelectProject={projectsHook.setSelectedProjectId}
              isViewer={projectsHook.isViewerOfActiveProject}
              onCreateSprint={sprintsHook.handleOpenCreateSprint}
              onEditSprint={sprintsHook.handleOpenEditSprint}
              onStartSprint={sprintsHook.handleStartSprint}
              onCompleteSprint={sprintsHook.handleCompleteSprint}
              onDeleteSprint={sprintsHook.handleDeleteSprint}
              onOpenSprintInKanban={(sprint) => {
                projectsHook.setSelectedProjectId(sprint.projectId);
                tasksHook.setSprintFilter(sprint.id);
                setActiveNav('kanban');
                setActiveView('kanban');
              }}
              onOpenTaskById={openTaskById}
              onToggleSprintTask={async (taskId, currentCompleted) => {
                try {
                  await api.tasks.update(taskId, { completed: !currentCompleted });
                  await Promise.all([sprintsHook.loadSprints(), tasksHook.loadTasks()]);
                } catch (err: any) {
                  showToast(err.message || 'Błąd zmiany statusu zadania', 'error');
                }
              }}
              onRemoveTaskFromSprint={sprintsHook.handleRemoveTaskFromSprint}
              onAssignTaskToSprint={sprintsHook.handleAssignTaskToSprint}
            />
          ) : (
            <>
              <TaskStatsHeader
                activeProject={projectsHook.activeProject}
                totalTasksCount={tasksHook.totalTasksCount}
                completedTasksCount={tasksHook.completedTasksCount}
                activeTasksCount={tasksHook.activeTasksCount}
                highPriorityCount={tasksHook.highPriorityCount}
                overdueCount={tasksHook.overdueCount}
                completionRate={tasksHook.completionRate}
                lowPct={tasksHook.lowPct}
                medPct={tasksHook.medPct}
                highPct={tasksHook.highPct}
                compPct={tasksHook.compPct}
              />

              <TaskFilterBar
                projects={projectsHook.projects}
                selectedProjectId={projectsHook.selectedProjectId}
                onSelectProject={projectsHook.setSelectedProjectId}
                assignedToMeOnly={tasksHook.assignedToMeOnly}
                onToggleAssignedToMe={() => tasksHook.setAssignedToMeOnly(!tasksHook.assignedToMeOnly)}
                priorityFilter={tasksHook.priorityFilter}
                onPriorityFilterChange={tasksHook.setPriorityFilter}
                tagFilter={tasksHook.tagFilter}
                onTagFilterChange={tasksHook.setTagFilter}
                availableTags={filterAvailableTags}
                sprintFilter={tasksHook.sprintFilter}
                onSprintFilterChange={tasksHook.setSprintFilter}
                availableSprints={filterAvailableSprints}
                sortBy={tasksHook.sortBy}
                sortOrder={tasksHook.sortOrder}
                onSortChange={(sb, so) => {
                  tasksHook.setSortBy(sb);
                  tasksHook.setSortOrder(so);
                }}
                onRefresh={handleRefresh}
                isSyncing={isSyncing}
                taskFilter={tasksHook.taskFilter}
                onTaskFilterChange={tasksHook.setTaskFilter}
                activeView={activeView}
                onViewChange={setActiveView}
                totalTasks={tasksHook.totalTasks}
                activeTasksCount={tasksHook.activeTasksCount}
                highPriorityCount={tasksHook.highPriorityCount}
                completedTasksCount={tasksHook.completedTasksCount}
              />

              {activeView === 'list' && (
                <TaskBacklogTable
                  tasks={tasksHook.tasks}
                  projects={projectsHook.projects}
                  onToggleTask={tasksHook.handleToggleTask}
                  onOpenEditTask={tasksHook.handleOpenEditTask}
                  onAssigneeChange={tasksHook.handleAssigneeChange}
                  onDeleteTask={tasksHook.handleDeleteTask}
                  isOverdue={tasksHook.isOverdue}
                  formatDate={tasksHook.formatDate}
                  onOpenMembersModal={projectsHook.handleOpenMembersModal}
                />
              )}

              {activeView === 'kanban' && (
                <KanbanBoard
                  tasks={tasksHook.tasks}
                  draggedTaskId={tasksHook.draggedTaskId}
                  setDraggedTaskId={tasksHook.setDraggedTaskId}
                  dragOverColumn={tasksHook.dragOverColumn}
                  setDragOverColumn={tasksHook.setDragOverColumn}
                  onKanbanDrop={tasksHook.handleKanbanDrop}
                  onOpenEditTask={tasksHook.handleOpenEditTask}
                  onToggleTask={tasksHook.handleToggleTask}
                  formatDate={tasksHook.formatDate}
                />
              )}

              {activeView === 'calendar' && (
                <CalendarView
                  tasks={tasksHook.tasks}
                  onOpenEditTask={tasksHook.handleOpenEditTask}
                  onToggleTask={tasksHook.handleToggleTask}
                  isOverdue={tasksHook.isOverdue}
                  formatDate={tasksHook.formatDate}
                />
              )}

              <TaskPaginationFooter
                page={tasksHook.page}
                setPage={tasksHook.setPage}
                limit={tasksHook.limit}
                setLimit={tasksHook.setLimit}
                totalTasks={tasksHook.totalTasks}
                totalPages={tasksHook.totalPages}
                tasksLength={tasksHook.tasks.length}
                onRefresh={handleRefresh}
                isSyncing={isSyncing}
              />
            </>
          )}
        </main>
      </div>

      <QuickTaskModal
        isOpen={tasksHook.isQuickTaskModalOpen}
        onClose={() => tasksHook.setIsQuickTaskModalOpen(false)}
        onSubmit={tasksHook.handleCreateTask}
        projects={projectsHook.projects}
        projectId={tasksHook.newTaskProjectId}
        setProjectId={tasksHook.setNewTaskProjectId}
        title={tasksHook.newTaskTitle}
        setTitle={tasksHook.setNewTaskTitle}
        description={tasksHook.newTaskDesc}
        setDescription={tasksHook.setNewTaskDesc}
        priority={tasksHook.newTaskPriority}
        setPriority={tasksHook.setNewTaskPriority}
        dueDate={tasksHook.newTaskDueDate}
        setDueDate={tasksHook.setNewTaskDueDate}
        assignedToId={tasksHook.newTaskAssignedToId}
        setAssignedToId={tasksHook.setNewTaskAssignedToId}
        availableAssignees={availableAssignees}
        sprintId={tasksHook.newTaskSprintId}
        setSprintId={tasksHook.setNewTaskSprintId}
        availableSprints={quickTaskAvailableSprints}
        selectedTagIds={tasksHook.newTaskTagIds}
        setSelectedTagIds={tasksHook.setNewTaskTagIds}
        availableTags={quickTaskAvailableTags}
        onCreateTag={(name, color) =>
          projectsHook.handleCreateTag(Number(tasksHook.newTaskProjectId), name, color)
        }
        onOpenMembersModal={projectsHook.handleOpenMembersModal}
      />

      <EditTaskModal
        task={tasksHook.editingTask}
        onClose={() => tasksHook.setEditingTask(null)}
        onSave={tasksHook.handleSaveEditTask}
        title={tasksHook.editTaskTitle}
        setTitle={tasksHook.setEditTaskTitle}
        description={tasksHook.editTaskDesc}
        setDescription={tasksHook.setEditTaskDesc}
        priority={tasksHook.editTaskPriority}
        setPriority={tasksHook.setEditTaskPriority}
        dueDate={tasksHook.editTaskDueDate}
        setDueDate={tasksHook.setEditTaskDueDate}
        assignedToId={tasksHook.editTaskAssignedToId}
        setAssignedToId={tasksHook.setEditTaskAssignedToId}
        sprintId={tasksHook.editTaskSprintId}
        setSprintId={tasksHook.setEditTaskSprintId}
        availableSprints={editTaskAvailableSprints}
        completed={tasksHook.editTaskCompleted}
        setCompleted={tasksHook.setEditTaskCompleted}
        availableAssignees={editTaskAvailableAssignees}
        selectedTagIds={tasksHook.editTaskTagIds}
        setSelectedTagIds={tasksHook.setEditTaskTagIds}
        availableTags={editTaskAvailableTags}
        onCreateTag={(name, color) =>
          projectsHook.handleCreateTag(Number(tasksHook.editTaskProjectId), name, color)
        }
        onOpenMembersModal={projectsHook.handleOpenMembersModal}
        taskComments={tasksHook.taskComments}
        loadingComments={tasksHook.loadingComments}
        newCommentText={tasksHook.newCommentText}
        setNewCommentText={tasksHook.setNewCommentText}
        isSubmittingComment={tasksHook.isSubmittingComment}
        onAddComment={tasksHook.handleAddComment}
        onDeleteComment={tasksHook.handleDeleteComment}
        taskAttachments={tasksHook.taskAttachments}
        loadingAttachments={tasksHook.loadingAttachments}
        uploadingAttachment={tasksHook.uploadingAttachment}
        onUploadAttachment={tasksHook.handleUploadAttachment}
        onDownloadAttachment={tasksHook.handleDownloadAttachment}
        onDeleteAttachment={tasksHook.handleDeleteAttachment}
        taskActivities={tasksHook.taskActivities}
        loadingActivities={tasksHook.loadingActivities}
        currentUser={user}
        activeProject={projectsHook.activeProject}
      />

      <ProjectModal
        isOpen={projectsHook.isNewProjectModalOpen}
        onClose={() => projectsHook.setIsNewProjectModalOpen(false)}
        onSubmit={projectsHook.handleCreateProject}
        name={projectsHook.newProjectName}
        setName={projectsHook.setNewProjectName}
        description={projectsHook.newProjectDesc}
        setDescription={projectsHook.setNewProjectDesc}
      />

      <ProjectModal
        isOpen={!!projectsHook.editingProject}
        isEdit
        title={
          projectsHook.editingProject
            ? `Edytuj projekt: ${projectsHook.editingProject.name}`
            : undefined
        }
        onClose={() => projectsHook.setEditingProject(null)}
        onSubmit={projectsHook.handleSaveEditProject}
        name={projectsHook.editProjectName}
        setName={projectsHook.setEditProjectName}
        description={projectsHook.editProjectDesc}
        setDescription={projectsHook.setEditProjectDesc}
      />

      <ProjectMembersModal
        isOpen={projectsHook.isMembersModalOpen}
        onClose={() => projectsHook.setIsMembersModalOpen(false)}
        activeProject={projectsHook.activeProject}
        projectMembers={projectsHook.projectMembers}
        currentUser={user}
        isOwnerOfActiveProject={projectsHook.isOwnerOfActiveProject}
        membersModalError={projectsHook.membersModalError || ''}
        newMemberEmail={projectsHook.newMemberEmail}
        setNewMemberEmail={projectsHook.setNewMemberEmail}
        newMemberRole={projectsHook.newMemberRole}
        setNewMemberRole={projectsHook.setNewMemberRole}
        onAddMember={projectsHook.handleAddMember}
        onRemoveMember={projectsHook.handleRemoveMember}
      />

      <SprintModal
        isOpen={sprintsHook.isSprintModalOpen}
        onClose={() => sprintsHook.setIsSprintModalOpen(false)}
        projects={projectsHook.projects}
        defaultProjectId={projectsHook.selectedProjectId}
        editingSprint={sprintsHook.editingSprint}
        onSave={sprintsHook.handleSaveSprint}
      />

      <ConfirmDialog
        config={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />

      {user && (
        <UserSettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
          currentUser={user}
          onUserUpdated={(updatedUser) => {
            setUser(updatedUser);
            projectsHook.loadProjects();
            tasksHook.loadTasks();
          }}
          showToast={showToast}
        />
      )}

      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenTask={(task) => tasksHook.handleOpenEditTask(task)}
        onSelectProject={(projId) => projectsHook.setSelectedProjectId(projId)}
        onSelectTagFilter={(projId, tagId) => {
          projectsHook.setSelectedProjectId(projId);
          tasksHook.setTagFilter(tagId);
        }}
        onQuickTaskOpen={() => tasksHook.setIsQuickTaskModalOpen(true)}
        projects={projectsHook.projects}
      />
    </div>
  );
}

export default App;
