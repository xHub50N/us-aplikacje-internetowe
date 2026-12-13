import React, { useState, useRef } from 'react';
import {
  Task,
  Priority,
  ProjectMember,
  TaskComment,
  TaskAttachment,
  ActivityLogItem,
  User,
  Project,
  Tag,
  SprintSummary,
} from '../../api';
import { Avatar } from '../common/Avatar';
import { SearchableAssigneeSelect } from '../common/SearchableAssigneeSelect';
import { TagSelector } from '../common/TagSelector';
import {
  X,
  MessageSquare,
  Trash2,
  Send,
  Paperclip,
  History,
  Upload,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  RotateCcw,
  UserCheck,
  Milestone,
  Pencil,
  PlusCircle,
} from 'lucide-react';

interface EditTaskModalProps {
  task: Task | null;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
  title: string;
  setTitle: (val: string) => void;
  description: string;
  setDescription: (val: string) => void;
  priority: Priority;
  setPriority: (val: Priority) => void;
  dueDate: string;
  setDueDate: (val: string) => void;
  assignedToId: number | '';
  setAssignedToId: (val: number | '') => void;
  sprintId?: number | '';
  setSprintId?: (val: number | '') => void;
  availableSprints?: SprintSummary[];
  completed: boolean;
  setCompleted: (val: boolean) => void;
  availableAssignees: ProjectMember[];
  selectedTagIds: number[];
  setSelectedTagIds: (ids: number[]) => void;
  availableTags?: Tag[];
  onCreateTag?: (name: string, color: string) => Promise<Tag | null>;
  taskComments: TaskComment[];
  loadingComments: boolean;
  newCommentText: string;
  setNewCommentText: (val: string) => void;
  isSubmittingComment: boolean;
  onAddComment: (e?: React.FormEvent | React.KeyboardEvent) => void;
  onDeleteComment: (commentId: number) => void;
  taskAttachments?: TaskAttachment[];
  loadingAttachments?: boolean;
  uploadingAttachment?: boolean;
  onUploadAttachment?: (file: File) => void;
  onDownloadAttachment?: (att: TaskAttachment) => void;
  onDeleteAttachment?: (att: TaskAttachment) => void;
  taskActivities?: ActivityLogItem[];
  loadingActivities?: boolean;
  currentUser: User | null;
  activeProject?: Project;
  onOpenMembersModal?: (projectId: number) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getActivityIcon(action: ActivityLogItem['action']) {
  switch (action) {
    case 'TASK_CREATED':
      return <PlusCircle size={13} color="#60a5fa" />;
    case 'TASK_COMPLETED':
      return <CheckCircle2 size={13} color="#34d399" />;
    case 'TASK_REOPENED':
      return <RotateCcw size={13} color="#fbbf24" />;
    case 'TASK_ASSIGNED':
      return <UserCheck size={13} color="#a78bfa" />;
    case 'TASK_SPRINT_CHANGED':
      return <Milestone size={13} color="#818cf8" />;
    case 'COMMENT_ADDED':
      return <MessageSquare size={13} color="#38bdf8" />;
    case 'ATTACHMENT_ADDED':
      return <Paperclip size={13} color="#34d399" />;
    case 'ATTACHMENT_DELETED':
      return <Trash2 size={13} color="#f87171" />;
    default:
      return <Pencil size={13} color="#94a3b8" />;
  }
}

export const EditTaskModal: React.FC<EditTaskModalProps> = ({
  task,
  onClose,
  onSave,
  title,
  setTitle,
  description,
  setDescription,
  priority,
  setPriority,
  dueDate,
  setDueDate,
  assignedToId,
  setAssignedToId,
  sprintId = '',
  setSprintId,
  availableSprints = [],
  completed,
  setCompleted,
  availableAssignees,
  selectedTagIds,
  setSelectedTagIds,
  availableTags,
  onCreateTag,
  taskComments,
  loadingComments,
  newCommentText,
  setNewCommentText,
  isSubmittingComment,
  onAddComment,
  onDeleteComment,
  taskAttachments = [],
  loadingAttachments = false,
  uploadingAttachment = false,
  onUploadAttachment,
  onDownloadAttachment,
  onDeleteAttachment,
  taskActivities = [],
  loadingActivities = false,
  currentUser,
  activeProject,
  onOpenMembersModal,
}) => {
  const [bottomTab, setBottomTab] = useState<'comments' | 'attachments' | 'history'>('comments');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!task) return null;

  // Wykrycie roli VIEWER w projekcie zadania
  const myMembership = availableAssignees.find((m) => m.userId === currentUser?.id);
  const isViewer = myMembership?.role === 'VIEWER';
  const isProjectOwner =
    activeProject?.userId === currentUser?.id || myMembership?.role === 'OWNER';

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUploadAttachment) {
      onUploadAttachment(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-window"
        style={{ maxWidth: '600px', width: '100%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title">Edycja zadania #TSK-{task.id}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={onSave}>
          <div className="modal-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
            <div className="form-field">
              <label>Tytuł zadania *</label>
              <input
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isViewer}
              />
            </div>

            <div className="form-field">
              <label>Opis</label>
              <textarea
                className="form-input"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isViewer}
              />
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label>Priorytet</label>
                <select
                  className="form-input"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  disabled={isViewer}
                >
                  <option value="LOW">Niski</option>
                  <option value="MEDIUM">Średni</option>
                  <option value="HIGH">Wysoki</option>
                </select>
              </div>
              <div className="form-field">
                <label>Termin</label>
                <input
                  type="date"
                  className="form-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={isViewer}
                />
              </div>
            </div>

            <div className="form-field">
              <label>Przypisana osoba</label>
              <SearchableAssigneeSelect
                value={assignedToId}
                onChange={(val) => setAssignedToId(val !== null ? val : '')}
                members={availableAssignees}
                placeholder="Wybierz osobę do przypisania..."
                disabled={isViewer}
                onOpenMembersModal={
                  !isViewer && onOpenMembersModal && task
                    ? () => onOpenMembersModal(task.projectId)
                    : undefined
                }
              />
            </div>

            {setSprintId && availableSprints.length > 0 && (
              <div className="form-field">
                <label>Sprint</label>
                <select
                  className="form-input"
                  value={sprintId}
                  onChange={(e) => setSprintId(e.target.value ? Number(e.target.value) : '')}
                  disabled={isViewer}
                >
                  <option value="">Backlog (brak sprintu)</option>
                  {availableSprints.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.status === 'ACTIVE' ? 'Aktywny' : sp.status === 'PLANNED' ? 'Planowany' : 'Zakończony'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label>Etykiety / Tagi</label>
              <TagSelector
                availableTags={availableTags || []}
                selectedTagIds={selectedTagIds}
                onChange={setSelectedTagIds}
                onCreateTag={isViewer ? undefined : onCreateTag}
              />
            </div>

            <div className="form-field">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: isViewer ? 'not-allowed' : 'pointer' }}>
                <input
                  type="checkbox"
                  checked={completed}
                  onChange={(e) => setCompleted(e.target.checked)}
                  className="custom-task-checkbox"
                  disabled={isViewer}
                />
                <span>Oznacz zadanie jako ukończone</span>
              </label>
            </div>

            {/* Dolny panel z zakładkami: Komentarze | Załączniki | Historia */}
            <div className="task-comments-wrapper">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  borderBottom: '1px solid #1e293b',
                  paddingBottom: '10px',
                  marginBottom: '12px',
                }}
              >
                {(
                  [
                    {
                      id: 'comments',
                      label: `Komentarze (${taskComments.length})`,
                      icon: <MessageSquare size={14} />,
                    },
                    {
                      id: 'attachments',
                      label: `Załączniki (${taskAttachments.length})`,
                      icon: <Paperclip size={14} />,
                    },
                    {
                      id: 'history',
                      label: `Historia (${taskActivities.length})`,
                      icon: <History size={14} />,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBottomTab(tab.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border:
                        bottomTab === tab.id
                          ? '1px solid rgba(99, 102, 241, 0.5)'
                          : '1px solid transparent',
                      backgroundColor:
                        bottomTab === tab.id ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                      color: bottomTab === tab.id ? '#e0e7ff' : '#94a3b8',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* ZAKŁADKA 1: KOMENTARZE */}
              {bottomTab === 'comments' && (
                <>
                  <div className="comments-list-box">
                    {loadingComments ? (
                      <div className="comment-empty-hint">Ładowanie komentarzy...</div>
                    ) : taskComments.length === 0 ? (
                      <div className="comment-empty-hint">
                        Brak komentarzy. Bądź pierwszą osobą, która skomentuje to zadanie!
                      </div>
                    ) : (
                      taskComments.map((comment) => {
                        const isMyComment = comment.userId === currentUser?.id;
                        const canDelete = !isViewer && (isMyComment || isProjectOwner);

                        return (
                          <div key={comment.id} className="comment-bubble-item">
                            <div className="comment-top-bar">
                              <div className="comment-user-info">
                                <Avatar user={comment.user} size={20} />
                                <span className="comment-user-name">
                                  {comment.user?.name || comment.user?.email || 'Użytkownik'}{' '}
                                  {isMyComment && '(Ty)'}
                                </span>
                                <span className="comment-timestamp">
                                  {new Date(comment.createdAt).toLocaleString('pl-PL', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              {canDelete && (
                                <button
                                  type="button"
                                  className="comment-delete-icon-btn"
                                  title="Usuń komentarz"
                                  onClick={() => onDeleteComment(comment.id)}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                            <div className="comment-text-content">{comment.content}</div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {!isViewer && (
                    <div className="add-comment-box">
                      <textarea
                        className="add-comment-textarea"
                        placeholder="Napisz komentarz... (Powiadomimy wykonawcę zadania)"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            onAddComment(e);
                          }
                        }}
                      />
                      <div className="add-comment-btn-row">
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{
                            height: '28px',
                            fontSize: '11px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          disabled={!newCommentText.trim() || isSubmittingComment}
                          onClick={onAddComment}
                        >
                          <Send size={12} />
                          {isSubmittingComment ? 'Wysyłanie...' : 'Wyślij komentarz (Ctrl+Enter)'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ZAKŁADKA 2: ZAŁĄCZNIKI */}
              {bottomTab === 'attachments' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {!isViewer && onUploadAttachment && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '10px 12px',
                        backgroundColor: '#0b1120',
                        border: '1px dashed #334155',
                        borderRadius: '8px',
                      }}
                    >
                      <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                        Obsługiwane: obrazy, PDF, TXT, CSV, DOCX, XLSX, ZIP (maks. 5 MB)
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        style={{ display: 'none' }}
                        accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,.txt,.csv,.md,.json,.doc,.docx,.xls,.xlsx,.zip"
                        onChange={handleFileSelected}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={uploadingAttachment}
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                          padding: '6px 12px',
                          fontSize: '12px',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        {uploadingAttachment ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        {uploadingAttachment ? 'Wgrywanie...' : 'Dodaj plik'}
                      </button>
                    </div>
                  )}

                  {loadingAttachments ? (
                    <div className="comment-empty-hint">Ładowanie załączników...</div>
                  ) : taskAttachments.length === 0 ? (
                    <div className="comment-empty-hint">
                      Brak załączników w tym zadaniu.
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        maxHeight: '220px',
                        overflowY: 'auto',
                      }}
                    >
                      {taskAttachments.map((att) => {
                        const isImage = att.mimeType.startsWith('image/');
                        const canDelete =
                          !isViewer &&
                          (att.uploadedById === currentUser?.id || isProjectOwner);

                        return (
                          <div
                            key={att.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              padding: '8px 10px',
                              backgroundColor: '#0b1120',
                              border: '1px solid #1e293b',
                              borderRadius: '8px',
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
                              <div
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '6px',
                                  backgroundColor: isImage
                                    ? 'rgba(16, 185, 129, 0.12)'
                                    : 'rgba(99, 102, 241, 0.12)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {isImage ? (
                                  <ImageIcon size={15} color="#34d399" />
                                ) : (
                                  <FileText size={15} color="#818cf8" />
                                )}
                              </div>
                              <div style={{ overflow: 'hidden' }}>
                                <div
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    color: '#f8fafc',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title={att.filename}
                                >
                                  {att.filename}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                  {formatFileSize(att.size)} • {att.uploadedBy?.name || 'Użytkownik'} •{' '}
                                  {new Date(att.createdAt).toLocaleDateString('pl-PL')}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {onDownloadAttachment && (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  title="Pobierz plik"
                                  onClick={() => onDownloadAttachment(att)}
                                >
                                  <Download size={13} />
                                </button>
                              )}
                              {canDelete && onDeleteAttachment && (
                                <button
                                  type="button"
                                  className="table-action-btn danger"
                                  title="Usuń załącznik"
                                  onClick={() => onDeleteAttachment(att)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ZAKŁADKA 3: HISTORIA AKTYWNOŚCI (AUDIT LOG) */}
              {bottomTab === 'history' && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    maxHeight: '240px',
                    overflowY: 'auto',
                  }}
                >
                  {loadingActivities ? (
                    <div className="comment-empty-hint">Ładowanie historii aktywności...</div>
                  ) : taskActivities.length === 0 ? (
                    <div className="comment-empty-hint">
                      Brak zarejestrowanych zmian dla tego zadania.
                    </div>
                  ) : (
                    taskActivities.map((act) => (
                      <div
                        key={act.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '8px 10px',
                          backgroundColor: '#0b1120',
                          border: '1px solid #1e293b',
                          borderRadius: '8px',
                        }}
                      >
                        <div
                          style={{
                            marginTop: '2px',
                            width: '24px',
                            height: '24px',
                            borderRadius: '999px',
                            backgroundColor: '#111827',
                            border: '1px solid #1e293b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {getActivityIcon(act.action)}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              marginBottom: '2px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Avatar user={act.user} size={16} />
                              <span style={{ fontSize: '12px', fontWeight: 600, color: '#e2e8f0' }}>
                                {act.user?.name || 'Użytkownik'}
                              </span>
                            </div>
                            <span style={{ fontSize: '11px', color: '#64748b', whiteSpace: 'nowrap' }}>
                              {new Date(act.createdAt).toLocaleString('pl-PL', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.4 }}>
                            {act.details}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {isViewer ? 'Zamknij' : 'Anuluj'}
            </button>
            {!isViewer && (
              <button type="submit" className="btn-primary">
                Zapisz zmiany
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
