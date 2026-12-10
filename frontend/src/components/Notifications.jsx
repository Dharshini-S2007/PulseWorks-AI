import { useState, useEffect } from "react";
import { Bell, Check, X } from "lucide-react";
import API from "../api/axios";
import "./Notifications.css";

function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load notifications and listen for real-time updates
  useEffect(() => {
    let isMounted = true;

    const loadNotifications = async () => {
      try {
        const response = await API.get("/activities/notifications");

        if (isMounted && response.data.success) {
          setNotifications(response.data.notifications);
          setUnreadCount(response.data.unreadCount);
        }
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadNotifications();

    const handleNewNotification = (event) => {
      const notification = event.detail;

      setNotifications((previous) => {
        if (previous.some((item) => item._id === notification._id)) {
          return previous;
        }

        return [notification, ...previous].slice(0, 50);
      });

      setUnreadCount((previous) => previous + 1);
    };

    window.addEventListener("newNotification", handleNewNotification);

    return () => {
      isMounted = false;
      window.removeEventListener("newNotification", handleNewNotification);
    };
  }, []);

  // Mark notification as read
  const markAsRead = async (id) => {
    try {
      const response = await API.put(
        `/activities/notifications/${id}/read`
      );

      if (response.data.success) {
        setNotifications((previous) =>
          previous.map((item) =>
            item._id === id
              ? {
                  ...item,
                  readBy: [
                    ...(item.readBy || []),
                    JSON.parse(
                      localStorage.getItem("pulseworks_user") || "null"
                    )?._id,
                  ].filter(Boolean),
                }
              : item
          )
        );

        setUnreadCount((previous) => Math.max(0, previous - 1));
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  // Check whether notification is read
  const isRead = (notification) => {
    const user = JSON.parse(
      localStorage.getItem("pulseworks_user") || "null"
    );

    return notification.readBy?.some(
      (id) => String(id) === String(user?._id)
    );
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString();
  };

  return (
    <div className="notification-container">
      <button
        className="notification-bell"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label="Notifications"
      >
        <Bell size={22} />

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <div>
              <h3>Notifications</h3>
              <span>{unreadCount} unread</span>
            </div>

            <button
              className="notification-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
            >
              <X size={19} />
            </button>
          </div>

          <div className="notification-list">
            {loading && notifications.length === 0 ? (
              <p className="notification-empty">
                Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="notification-empty">
                No notifications yet.
              </p>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification._id}
                  className={`notification-item ${
                    isRead(notification) ? "read" : "unread"
                  }`}
                >
                  <div className="notification-content">
                    <strong>
                      {notification.activityType.replaceAll("_", " ")}
                    </strong>

                    <p>{notification.message}</p>

                    <small>{formatDate(notification.createdAt)}</small>
                  </div>

                  {!isRead(notification) && (
                    <button
                      className="notification-mark-read"
                      title="Mark as read"
                      onClick={() => markAsRead(notification._id)}
                    >
                      <Check size={17} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Notifications;