import React, { useState, useEffect, useMemo } from 'react';
import { Project, ProjectMember, ProjectRole, User, api } from '../../api';
import { Avatar } from '../common/Avatar';
import {
  X,
  UserPlus,
  Trash2,
  Search,
  Users,
  Mail,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

interface ProjectMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProject?: Project;
  projectMembers: ProjectMember[];
  currentUser: User;
  isOwnerOfActiveProject: boolean;
  membersModalError: string;
  newMemberEmail: string;
  setNewMemberEmail: (val: string) => void;
  newMemberRole: ProjectRole;
  setNewMemberRole: (role: ProjectRole) => void;
  onAddMember: (
    e?: React.FormEvent,
    customPayload?: { userId?: number; email?: string; role?: ProjectRole }
  ) => void;
  onRemoveMember: (projectId: number, userId: number, userName: string) => void;
}

export const ProjectMembersModal: React.FC<ProjectMembersModalProps> = ({
  isOpen,
  onClose,
  activeProject,
  projectMembers,
  currentUser,
  isOwnerOfActiveProject,
  membersModalError,
  newMemberEmail,
  setNewMemberEmail,
  newMemberRole,
  setNewMemberRole,
  onAddMember,
  onRemoveMember,
}) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'email'>('browse');
  const [systemUsers, setSystemUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoles, setUserRoles] = useState<Record<number, ProjectRole>>({});
  const [addingUserId, setAddingUserId] = useState<number | null>(null);

  // Pobierz użytkowników z bazy po otwarciu okna
  useEffect(() => {
    if (isOpen && isOwnerOfActiveProject) {
      setLoadingUsers(true);
      api.users
        .getAll()
        .then((users) => {
          setSystemUsers(users);
        })
        .catch((err) => {
          console.error('Błąd pobierania użytkowników:', err);
        })
        .finally(() => {
          setLoadingUsers(false);
        });
    }
  }, [isOpen, isOwnerOfActiveProject]);

  // Mapa aktualnych członków dla szybkiego sprawdzenia obecności
  const memberMap = useMemo(() => {
    const map = new Map<number, ProjectMember>();
    projectMembers.forEach((m) => map.set(m.userId, m));
    return map;
  }, [projectMembers]);

  // Filtrowanie użytkowników systemu
  const filteredSystemUsers = useMemo(() => {
    const query = userSearchQuery.trim().toLowerCase();
    if (!query) return systemUsers;
    return systemUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query)
    );
  }, [systemUsers, userSearchQuery]);

  if (!isOpen) return null;

  const handleAddUserFromList = async (targetUser: User) => {
    const role = userRoles[targetUser.id] || 'MEMBER';
    setAddingUserId(targetUser.id);
    try {
      await onAddMember(undefined, { userId: targetUser.id, role });
    } finally {
      setAddingUserId(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-window"
        style={{ maxWidth: '560px', width: '100%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={18} color="#6366f1" />
            <h3 className="modal-title">
              Członkowie zespołu — {activeProject?.name || 'Projekt'}
            </h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
          {membersModalError && <div className="error-banner">{membersModalError}</div>}

          {/* Sekcja dodawania użytkowników (tylko dla właściciela projektu) */}
          {isOwnerOfActiveProject && (
            <div
              style={{
                backgroundColor: '#0b1120',
                borderRadius: '10px',
                border: '1px solid #1e293b',
                padding: '14px',
                marginBottom: '20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                    letterSpacing: '0.05em',
                  }}
                >
                  Dodaj osobę do projektu
                </span>

                {/* Przełącznik trybu: lista użytkowników / ręczny e-mail */}
                <div
                  style={{
                    display: 'flex',
                    backgroundColor: '#111827',
                    borderRadius: '6px',
                    padding: '2px',
                    border: '1px solid #1e293b',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('browse')}
                    style={{
                      background: activeTab === 'browse' ? '#1e293b' : 'transparent',
                      color: activeTab === 'browse' ? '#f8fafc' : '#64748b',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Users size={12} />
                    Użytkownicy w bazie ({systemUsers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('email')}
                    style={{
                      background: activeTab === 'email' ? '#1e293b' : 'transparent',
                      color: activeTab === 'email' ? '#f8fafc' : '#64748b',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Mail size={12} />
                    Wpisz e-mail
                  </button>
                </div>
              </div>

              {/* TRYB 1: Wyszukiwanie i wybór z listy zarejestrowanych kont */}
              {activeTab === 'browse' && (
                <div>
                  <div
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      marginBottom: '10px',
                    }}
                  >
                    <Search
                      size={14}
                      color="#64748b"
                      style={{ position: 'absolute', left: '10px' }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Szukaj po nazwisku, imieniu lub emailu..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      style={{ paddingLeft: '32px', fontSize: '12px' }}
                    />
                    {userSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setUserSearchQuery('')}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {loadingUsers ? (
                    <div
                      style={{
                        padding: '20px',
                        textAlign: 'center',
                        color: '#64748b',
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                      }}
                    >
                      <Loader2 size={16} className="animate-spin" />
                      Ładowanie użytkowników...
                    </div>
                  ) : filteredSystemUsers.length === 0 ? (
                    <div
                      style={{
                        padding: '16px',
                        textAlign: 'center',
                        color: '#64748b',
                        fontSize: '12px',
                      }}
                    >
                      Nie znaleziono użytkowników w bazie pasujących do "{userSearchQuery}"
                    </div>
                  ) : (
                    <div
                      style={{
                        maxHeight: '220px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        paddingRight: '4px',
                      }}
                    >
                      {filteredSystemUsers.map((u) => {
                        const existing = memberMap.get(u.id);
                        const isSelf = u.id === currentUser.id;
                        const role = userRoles[u.id] || 'MEMBER';
                        const isAdding = addingUserId === u.id;

                        return (
                          <div
                            key={u.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 10px',
                              backgroundColor: '#111827',
                              borderRadius: '6px',
                              border: '1px solid #1e293b',
                              gap: '8px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                overflow: 'hidden',
                                flex: 1,
                              }}
                            >
                              <Avatar user={u} size={28} />
                              <div
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    color: '#f8fafc',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {u.name}
                                  </span>
                                  {isSelf && (
                                    <span style={{ color: '#6366f1', fontSize: '10px' }}>(Ty)</span>
                                  )}
                                </div>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    color: '#64748b',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {u.email}
                                </span>
                              </div>
                            </div>

                            {existing ? (
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '11px',
                                  color: existing.role === 'OWNER' ? '#60a5fa' : '#34d399',
                                  backgroundColor:
                                    existing.role === 'OWNER'
                                      ? 'rgba(59, 130, 246, 0.1)'
                                      : 'rgba(16, 185, 129, 0.1)',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                <CheckCircle2 size={12} />
                                <span>
                                  {existing.role === 'OWNER'
                                    ? 'Właściciel'
                                    : existing.role === 'VIEWER'
                                    ? 'Widz'
                                    : 'Członek'}
                                </span>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <select
                                  className="form-input"
                                  value={role}
                                  onChange={(e) =>
                                    setUserRoles((prev) => ({
                                      ...prev,
                                      [u.id]: e.target.value as ProjectRole,
                                    }))
                                  }
                                  style={{
                                    padding: '4px 6px',
                                    fontSize: '11px',
                                    height: '28px',
                                    width: 'auto',
                                  }}
                                >
                                  <option value="MEMBER">Edytor</option>
                                  <option value="VIEWER">Widz</option>
                                </select>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  onClick={() => handleAddUserFromList(u)}
                                  disabled={isAdding}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: '11px',
                                    height: '28px',
                                    whiteSpace: 'nowrap',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  {isAdding ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <UserPlus size={12} />
                                  )}
                                  Dodaj
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TRYB 2: Ręczne wpisanie adresu e-mail */}
              {activeTab === 'email' && (
                <form onSubmit={onAddMember}>
                  <label
                    style={{
                      fontSize: '11px',
                      color: '#94a3b8',
                      display: 'block',
                      marginBottom: '6px',
                    }}
                  >
                    Wpisz dokładny adres e-mail zarejestrowanego użytkownika:
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="email"
                      required
                      className="form-input"
                      placeholder="adres@example.com"
                      value={newMemberEmail}
                      onChange={(e) => setNewMemberEmail(e.target.value)}
                      style={{ flex: 1, fontSize: '12px' }}
                    />
                    <select
                      className="form-input"
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value as ProjectRole)}
                      style={{ width: 'auto', fontSize: '12px' }}
                    >
                      <option value="MEMBER">Edytor (MEMBER)</option>
                      <option value="VIEWER">Widz (VIEWER)</option>
                    </select>
                    <button
                      type="submit"
                      className="btn-primary"
                      style={{ whiteSpace: 'nowrap', fontSize: '12px' }}
                    >
                      <UserPlus size={14} style={{ marginRight: '4px' }} /> Dodaj
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Lista aktualnych członków */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: '#64748b',
                letterSpacing: '0.05em',
              }}
            >
              Aktywni członkowie zespołu ({projectMembers.length})
            </span>
            {projectMembers.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  backgroundColor: '#0b1120',
                  borderRadius: '8px',
                  border: '1px solid #1e293b',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Avatar user={m.user} size={30} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: '#f8fafc' }}>
                      {m.user?.name || `Użytkownik #${m.userId}`}
                      {m.userId === currentUser.id && ' (Ty)'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {m.user?.email} •{' '}
                      {m.role === 'OWNER'
                        ? '👑 Właściciel'
                        : m.role === 'VIEWER'
                        ? '👁️ Widz (Tylko odczyt)'
                        : '✏️ Edytor (MEMBER)'}
                    </div>
                  </div>
                </div>

                <div>
                  {(isOwnerOfActiveProject && m.role !== 'OWNER') ||
                  m.userId === currentUser.id ? (
                    <button
                      type="button"
                      className="table-action-btn danger"
                      onClick={() =>
                        activeProject &&
                        onRemoveMember(activeProject.id, m.userId, m.user?.name || '')
                      }
                      title={m.userId === currentUser.id ? 'Opuść projekt' : 'Usuń członka'}
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
};
