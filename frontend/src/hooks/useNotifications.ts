import { useState, useCallback } from 'react';
import { api, Notification } from '../api';

export function useNotifications(
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void
) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.notifications.getAll({ limit: 30 });
      setNotifications(data.items);
      setUnreadCount(data.unreadCount);
    } catch (err: any) {
      console.error('Błąd ładowania powiadomień:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleMarkAsRead = useCallback(async (id: number) => {
    try {
      await api.notifications.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err: any) {
      console.error('Błąd oznaczania powiadomienia jako przeczytane:', err);
    }
  }, []);

  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await api.notifications.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      if (showToast) {
        showToast('Wszystkie powiadomienia oznaczone jako przeczytane', 'success');
      }
    } catch (err: any) {
      console.error('Błąd oznaczania wszystkich powiadomień:', err);
    }
  }, [showToast]);

  const handleDeleteNotification = useCallback(async (id: number) => {
    try {
      const target = notifications.find((n) => n.id === id);
      await api.notifications.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.read) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err: any) {
      console.error('Błąd usuwania powiadomienia:', err);
    }
  }, [notifications]);

  // Obsługa powiadomienia przychodzącego w czasie rzeczywistym przez SSE
  const handleIncomingNotification = useCallback(
    (newNotif: Notification) => {
      setNotifications((prev) => [newNotif, ...prev]);
      setUnreadCount((prev) => prev + 1);
      if (showToast) {
        showToast(`🔔 ${newNotif.title}: ${newNotif.message}`, 'info');
      }
    },
    [showToast]
  );

  return {
    notifications,
    unreadCount,
    isDropdownOpen,
    setIsDropdownOpen,
    loading,
    loadNotifications,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleDeleteNotification,
    handleIncomingNotification,
  };
}
