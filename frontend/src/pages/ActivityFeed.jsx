import { useState, useEffect } from "react";
import {
  Activity,
  RefreshCw,
  User,
  Users,
  FolderKanban,
  ClipboardList,
} from "lucide-react";

import API from "../api/axios";
import "./ActivityFeed.css";

function ActivityFeed() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  // MANUAL REFRESH
  const handleRefresh = async () => {
    try {
      setLoading(true);

      const response = await API.get("/activities");

      setActivities(response.data.activities || []);
    } catch (error) {
      console.error("Unable to fetch activities:", error);

      alert(
        error.response?.data?.message ||
          "Unable to load activity feed."
      );
    } finally {
      setLoading(false);
    }
  };

  // LOAD ACTIVITIES AND LISTEN FOR REAL-TIME UPDATES
  useEffect(() => {
    let isMounted = true;

    const loadActivities = async () => {
      try {
        const response = await API.get("/activities");

        if (isMounted) {
          setActivities(response.data.activities || []);
        }
      } catch (error) {
        console.error("Unable to fetch activities:", error);

        if (isMounted) {
          alert(
            error.response?.data?.message ||
              "Unable to load activity feed."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadActivities();

    const handleNewActivity = () => {
      loadActivities();
    };

    window.addEventListener(
      "newNotification",
      handleNewActivity
    );

    return () => {
      isMounted = false;

      window.removeEventListener(
        "newNotification",
        handleNewActivity
      );
    };
  }, []);

  // ACTIVITY ICON
  const getActivityIcon = (type) => {
    if (type?.startsWith("USER")) {
      return <User size={20} />;
    }

    if (type?.startsWith("TEAM")) {
      return <Users size={20} />;
    }

    if (type?.startsWith("PROJECT")) {
      return <FolderKanban size={20} />;
    }

    if (type?.startsWith("TASK")) {
      return <ClipboardList size={20} />;
    }

    return <Activity size={20} />;
  };

  // DATE FORMAT
  const formatDate = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="activity-page">
      <header className="activity-header">
        <div>
          <span className="activity-label">
            WORKSPACE
          </span>

          <h1>Activity Feed</h1>

          <p>
            Stay updated with recent workspace activities.
          </p>
        </div>

        <button
          className="activity-refresh"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </header>

      <section className="activity-content">
        <div className="activity-section-heading">
          <div>
            <h2>Recent Activities</h2>
            <p>
              Latest updates from your workspace
            </p>
          </div>

          <span className="activity-count">
            {activities.length} Activities
          </span>
        </div>

        {loading ? (
          <div className="activity-empty">
            <RefreshCw size={30} />
            <p>Loading activities...</p>
          </div>
        ) : activities.length === 0 ? (
          <div className="activity-empty">
            <Activity size={35} />
            <h3>No activities yet</h3>
            <p>
              Workspace activities will appear here.
            </p>
          </div>
        ) : (
          <div className="activity-list">
            {activities.map((item) => (
              <div
                className="activity-item"
                key={item._id}
              >
                <div className="activity-icon">
                  {getActivityIcon(item.activityType)}
                </div>

                <div className="activity-details">
                  <div className="activity-item-heading">
                    <h3>
                      {item.activityType?.replaceAll("_", " ")}
                    </h3>

                    <span>
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <p>{item.message}</p>

                  <div className="activity-performer">
                    <User size={14} />

                    <span>
                      {item.performedBy?.name ||
                        item.performedBy?.fullName ||
                        "Workspace User"}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="activity-footer">
        © 2026 PulseWorks-AI. All rights reserved.
      </footer>
    </div>
  );
}

export default ActivityFeed;