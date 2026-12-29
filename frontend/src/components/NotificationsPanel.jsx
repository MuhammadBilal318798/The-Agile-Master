import React from 'react';
import { Bell, CheckCheck, Check, Inbox } from 'lucide-react';

const formatTimestamp = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export default function NotificationsPanel({
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead
}) {
  return (
    <div
      id="notifications-section"
      className="bg-white/90 backdrop-blur-sm rounded-2xl border border-pink-100/80 shadow-lg shadow-pink-900/5 overflow-hidden mb-8"
    >
      <div className="px-6 py-4 bg-gradient-to-r from-pink-50/90 via-white to-yellow-50/80 border-b border-pink-100/70 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold text-[#2D1B3D] flex items-center gap-2.5">
          <span className="p-1.5 bg-pink-100 text-[#DB2777] rounded-lg">
            <Bell className="w-4 h-4" />
          </span>
          Notifications
          {unreadCount > 0 && (
            <span className="bg-gradient-to-r from-[#DB2777] to-[#F59E0B] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">
              {unreadCount} new
            </span>
          )}
        </h2>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DB2777] hover:text-pink-700 hover:bg-pink-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="p-8 text-center text-slate-500 text-sm flex flex-col items-center gap-2">
          <Inbox className="w-7 h-7 text-pink-300" />
          <p>No notifications yet. You will be notified when a Product Owner assigns you to a project.</p>
        </div>
      ) : (
        <div className="divide-y divide-pink-50 max-h-96 overflow-y-auto">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`px-6 py-4 flex items-start justify-between gap-4 transition-colors ${
                item.isRead ? 'bg-white' : 'bg-yellow-50/60'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                    item.isRead ? 'bg-slate-200' : 'bg-pink-500'
                  }`}
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm ${
                      item.isRead ? 'text-slate-600' : 'text-[#2D1B3D] font-semibold'
                    }`}
                  >
                    {item.message}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {formatTimestamp(item.createdAt)}
                  </p>
                </div>
              </div>
              {!item.isRead && (
                <button
                  type="button"
                  onClick={() => onMarkAsRead(item._id)}
                  title="Mark as read"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#DB2777] hover:bg-white border border-transparent hover:border-pink-200 px-2 py-1 rounded-lg transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
