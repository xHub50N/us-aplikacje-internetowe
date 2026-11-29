import React, { useEffect, useRef } from 'react';
import { Notification } from '../../api';
import {
  UserCheck,
  MessageSquare,
  FolderPlus,
  Bell,
  CheckCheck,
  Trash2,
  Clock,
} from 'lucide-react';

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  unreadCount: number;
  onMarkAsRead: (id: number) => void;
  onMarkAllAsRead: () => void;
  onDeleteNotification: (id: number) => void;
  onOpenTaskById?: (taskId: number) => void;
  onSelectProjectById?: (projectId: number) => void;
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const time = new Date(dateStr).getTime();
  const diffSec = Math.floor((now - time) / 1000);

  if (diffSec < 60) return 'przed chwilą';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min temu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} godz. temu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'wczoraj';
  if (diffDays < 7) return `${diffDays} dni temu`;

  const d = new Date(dateStr);
  return d.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onOpenTaskById,
  onSelectProjectById,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNotificationClick = (n: Notification) => {
    if (!n.read) {
      onMarkAsRead(n.id);
    }
    onClose();

    if (n.link) {
      if (n.link.startsWith('/tasks/') && onOpenTaskById) {
        const taskId = Number(n.link.replace('/tasks/', ''));
        if (!isNaN(taskId)) onOpenTaskById(taskId);
      } else if (n.link.startsWith('/projects/') && onSelectProjectById) {
        const projId = Number(n.link.replace('/projects/', ''));
        if (!isNaN(projId)) onSelectProjectById(projId);
      }
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'TASK_ASSIGNED':
        return <UserCheck size={16} color="#3b82f6" />;
      case 'TASK_COMMENT':
        return <MessageSquare size={16} color="#6366f1" />;
      case 'PROJECT_INVITATION':
        return <FolderPlus size={16} color="#10b981" />;
      default:
        return <Bell size={16} color="#f59e0b" />;
    }
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        top: 'calc(100% + 8px)',
        right: 0,
        width: '380px',
        maxWidth: '92vw',
        backgroundColor: '#0f172a',
        border: '1px solid #1e293b',
        borderRadius: '12px',
        boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.7)',
        zIndex: 1100,
        overflow: 'hidden',
        animation: 'modalIn 0.15s ease',
      }}
    >
      {/* Nagłówek powiadomień */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid #1e293b',
          backgroundColor: '#0b1120',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
            Powiadomienia
          </span>
          {unreadCount > 0 && (
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: '9999px',
                backgroundColor: '#ef4444',
                color: '#ffffff',
              }}
            >
              {unreadCount} nowe
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            style={{
              background: 'none',
              border: 'none',
              color: '#818cf8',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '2px 6px',
              borderRadius: '4px',
              transition: 'background-color 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(99, 102, 241, 0.1)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <CheckCheck size={13} />
            <span>Przeczytane</span>
          </button>
        )}
      </div>

      {/* Lista powiadomień */}
      <div
        style={{
          maxHeight: '380px',
          overflowY: 'auto',
        }}
      >
        {notifications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
            <Bell size={28} style={{ margin: '0 auto 8px auto', display: 'block', opacity: 0.5 }} />
            <p style={{ fontSize: '13px', margin: 0 }}>Brak powiadomień</p>
            <p style={{ fontSize: '11px', margin: '4px 0 0 0', color: '#475569' }}>
              Tutaj pojawią się informacje o przypisanych zadaniach i dyskusjach.
            </p>
          </div>
        ) : (
          notifications.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNotificationClick(item)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                padding: '12px 16px',
                borderBottom: '1px solid rgba(30, 41, 59, 0.6)',
                backgroundColor: item.read ? 'transparent' : 'rgba(99, 102, 241, 0.06)',
                cursor: 'pointer',
                transition: 'background-color 0.15s',
                position: 'relative',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = item.read
                  ? 'rgba(255, 255, 255, 0.03)'
                  : 'rgba(99, 102, 241, 0.1)';
                const btn = e.currentTarget.querySelector('.notif-del-btn') as HTMLElement;
                if (btn) btn.style.opacity = '1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = item.read
                  ? 'transparent'
                  : 'rgba(99, 102, 241, 0.06)';
                const btn = e.currentTarget.querySelector('.notif-del-btn') as HTMLElement;
                if (btn) btn.style.opacity = '0';
              }}
            >
              {/* Ikona w okręgu */}
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(15, 23, 42, 0.9)',
                  border: '1px solid #1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '1px',
                }}
              >
                {getNotificationIcon(item.type)}
              </div>

              {/* Treść */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                  <span
                    style={{
                      fontSize: '12.5px',
                      fontWeight: item.read ? 500 : 700,
                      color: item.read ? '#e2e8f0' : '#ffffff',
                    }}
                  >
                    {item.title}
                  </span>
                  {!item.read && (
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: '#60a5fa',
                        flexShrink: 0,
                      }}
                    />
                  )}
                </div>
                <p
                  style={{
                    fontSize: '11.5px',
                    color: '#94a3b8',
                    margin: 0,
                    lineHeight: 1.35,
                    wordBreak: 'break-word',
                  }}
                >
                  {item.message}
                </p>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '5px',
                    fontSize: '10.5px',
                    color: '#64748b',
                  }}
                >
                  <Clock size={11} />
                  <span>{formatRelativeTime(item.createdAt)}</span>
                </div>
              </div>

              {/* Przycisk usuwania (pojawia się na hover) */}
              <button
                type="button"
                className="notif-del-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteNotification(item.id);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                  opacity: 0,
                  transition: 'all 0.15s',
                  borderRadius: '4px',
                  alignSelf: 'center',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
                title="Usuń powiadomienie"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
