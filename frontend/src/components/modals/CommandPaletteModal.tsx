import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { api, Task, Project, Tag, SearchResults } from '../../api';
import { TagBadge } from '../common/TagBadge';
import {
  Search,
  CheckCircle2,
  Circle,
  FolderKanban,
  Tag as TagIcon,
  Plus,
  CornerDownLeft,
  X,
  Loader2,
} from 'lucide-react';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenTask: (task: Task) => void;
  onSelectProject: (projectId: number | null) => void;
  onSelectTagFilter?: (projectId: number, tagId: number) => void;
  onQuickTaskOpen: () => void;
  projects: Project[];
}

type PaletteItem =
  | { type: 'action'; id: string; label: string; icon: React.ReactNode; action: () => void }
  | { type: 'task'; id: number; data: Task }
  | { type: 'project'; id: number; data: Project }
  | { type: 'tag'; id: number; data: Tag };

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onOpenTask,
  onSelectProject,
  onSelectTagFilter,
  onQuickTaskOpen,
  projects,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({ tasks: [], projects: [], tags: [] });
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-focus po otwarciu
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Debounced search query
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ tasks: [], projects: [], tags: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await api.search(trimmed);
        setResults(data);
        setSelectedIndex(0);
      } catch (err) {
        console.error('Błąd wyszukiwania:', err);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  // Płaska lista elementów do nawigacji klawiaturą
  const flatItems: PaletteItem[] = useMemo(() => {
    if (!query.trim()) {
      // Domyślne szybkie akcje
      const defaultActions: PaletteItem[] = [
        {
          type: 'action',
          id: 'action-new-task',
          label: 'Utwórz nowe zadanie...',
          icon: <Plus size={15} color="#6366f1" />,
          action: () => {
            onClose();
            onQuickTaskOpen();
          },
        },
        {
          type: 'action',
          id: 'action-all-tasks',
          label: 'Pokaż wszystkie zadania',
          icon: <FolderKanban size={15} color="#10b981" />,
          action: () => {
            onClose();
            onSelectProject(null);
          },
        },
      ];

      const projectItems: PaletteItem[] = projects.slice(0, 5).map((p) => ({
        type: 'project',
        id: p.id,
        data: p,
      }));

      return [...defaultActions, ...projectItems];
    }

    const items: PaletteItem[] = [];
    results.tasks.forEach((t) => items.push({ type: 'task', id: t.id, data: t }));
    results.projects.forEach((p) => items.push({ type: 'project', id: p.id, data: p }));
    results.tags.forEach((t) => items.push({ type: 'tag', id: t.id, data: t }));
    return items;
  }, [query, results, projects, onClose, onQuickTaskOpen, onSelectProject]);

  const executeItem = useCallback(
    (item: PaletteItem) => {
      if (item.type === 'action') {
        item.action();
      } else if (item.type === 'task') {
        onClose();
        onOpenTask(item.data);
      } else if (item.type === 'project') {
        onClose();
        onSelectProject(item.id);
      } else if (item.type === 'tag') {
        onClose();
        if (onSelectTagFilter) {
          onSelectTagFilter(item.data.projectId, item.data.id);
        } else {
          onSelectProject(item.data.projectId);
        }
      }
    },
    [onClose, onOpenTask, onSelectProject, onSelectTagFilter]
  );

  // Obsługa klawiszy (strzałki góra/dół, Enter, Escape)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (flatItems.length ? (prev + 1) % flatItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (flatItems[selectedIndex]) {
          executeItem(flatItems[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, flatItems, selectedIndex, onClose, executeItem]);

  // Przewijanie listy do zaznaczonego elementu
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector('.palette-item-active') as HTMLElement | null;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      style={{
        zIndex: 2000,
        backgroundColor: 'rgba(5, 8, 16, 0.75)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '12vh',
      }}
    >
      <div
        className="modal-window command-palette-window"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '640px',
          maxWidth: '92vw',
          backgroundColor: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '75vh',
        }}
      >
        {/* Pasek wprowadzania wyszukiwania */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '14px 18px',
            borderBottom: '1px solid #1e293b',
            backgroundColor: '#0b1120',
          }}
        >
          {loading ? (
            <Loader2 size={18} color="#6366f1" className="spinner-icon" />
          ) : (
            <Search size={18} color="#64748b" />
          )}
          <input
            ref={inputRef}
            type="text"
            placeholder="Szukaj zadań, projektów, etykiet..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '15px',
              color: '#f8fafc',
            }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                padding: '2px',
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <span
              style={{
                fontSize: '11px',
                padding: '2px 6px',
                borderRadius: '4px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                color: '#64748b',
                fontFamily: 'monospace',
              }}
            >
              ESC
            </span>
          )}
        </div>

        {/* Lista wyników */}
        <div
          ref={listRef}
          style={{
            overflowY: 'auto',
            padding: '8px',
            flex: 1,
          }}
        >
          {flatItems.length === 0 && !loading && (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b', fontSize: '13px' }}>
              Nie znaleziono wyników dla frazy "{query}".
            </div>
          )}

          {/* Sekcja: Akcje lub zadania */}
          {flatItems.map((item, index) => {
            const isSelected = index === selectedIndex;

            return (
              <div
                key={`${item.type}-${item.id}`}
                className={`palette-item ${isSelected ? 'palette-item-active' : ''}`}
                onClick={() => executeItem(item)}
                onMouseEnter={() => setSelectedIndex(index)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                  border: isSelected ? '1px solid rgba(99, 102, 241, 0.3)' : '1px solid transparent',
                  transition: 'all 0.1s ease',
                  marginBottom: '2px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  {item.type === 'action' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {item.icon}
                      <span style={{ fontSize: '13px', fontWeight: 500, color: '#f8fafc' }}>
                        {item.label}
                      </span>
                    </div>
                  )}

                  {item.type === 'task' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                      {item.data.completed ? (
                        <CheckCircle2 size={15} color="#10b981" style={{ flexShrink: 0 }} />
                      ) : (
                        <Circle size={15} color="#60a5fa" style={{ flexShrink: 0 }} />
                      )}
                      <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace', flexShrink: 0 }}>
                        #TSK-{item.data.id}
                      </span>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 500,
                          color: '#f8fafc',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.data.title}
                      </span>
                      {item.data.project && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'rgba(99, 102, 241, 0.12)',
                            color: '#a5b4fc',
                            flexShrink: 0,
                          }}
                        >
                          {item.data.project.name}
                        </span>
                      )}
                      {item.data.tags && item.data.tags.length > 0 && (
                        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                          {item.data.tags.slice(0, 2).map((tg) => (
                            <TagBadge key={tg.id} tag={tg} size="sm" />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {item.type === 'project' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <FolderKanban size={15} color="#818cf8" style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                        {item.data.name}
                      </span>
                      {item.data.description && (
                        <span
                          style={{
                            fontSize: '11px',
                            color: '#64748b',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          — {item.data.description}
                        </span>
                      )}
                    </div>
                  )}

                  {item.type === 'tag' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <TagIcon size={14} color={item.data.color} style={{ flexShrink: 0 }} />
                      <TagBadge tag={item.data} size="sm" />
                      {item.data.project && (
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          w projekcie <strong>{item.data.project.name}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '8px', flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: '10px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      fontWeight: 600,
                      color:
                        item.type === 'task'
                          ? '#60a5fa'
                          : item.type === 'project'
                          ? '#818cf8'
                          : item.type === 'tag'
                          ? '#f472b6'
                          : '#94a3b8',
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                    }}
                  >
                    {item.type === 'task'
                      ? 'Zadanie'
                      : item.type === 'project'
                      ? 'Projekt'
                      : item.type === 'tag'
                      ? 'Tag'
                      : 'Akcja'}
                  </span>
                  {isSelected && <CornerDownLeft size={13} color="#a5b4fc" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Dolny pasek podpowiedzi skrótów */}
        <div
          style={{
            padding: '8px 16px',
            borderTop: '1px solid #1e293b',
            backgroundColor: '#0b1120',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#64748b',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span>
              <kbd style={{ backgroundColor: '#1e293b', padding: '1px 4px', borderRadius: '3px' }}>↑</kbd>{' '}
              <kbd style={{ backgroundColor: '#1e293b', padding: '1px 4px', borderRadius: '3px' }}>↓</kbd> Nawiguj
            </span>
            <span>
              <kbd style={{ backgroundColor: '#1e293b', padding: '1px 4px', borderRadius: '3px' }}>↵</kbd> Wybierz
            </span>
            <span>
              <kbd style={{ backgroundColor: '#1e293b', padding: '1px 4px', borderRadius: '3px' }}>ESC</kbd> Zamknij
            </span>
          </div>
          <span>Szybkie wyszukiwanie</span>
        </div>
      </div>
    </div>
  );
};
