import { useEffect, useState } from "react";
import { Activity, Clock, CalendarDays } from "lucide-react";
import "./SystemBanner.css";

function SystemBanner() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentTime.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  const formattedTime = currentTime.toLocaleTimeString("en-IN");

  return (
    <div className="system-banner">
      <div className="system-banner-brand">
        <h2>PulseWorks-AI</h2>
        <span>Task Management System</span>
      </div>

      <div className="system-banner-details">
        <div className="system-banner-item">
          <span className="environment-dot"></span>
          <span>Development</span>
        </div>

        <div className="system-banner-item">
          <Activity size={16} />
          <span>System Online</span>
        </div>

        <div className="system-banner-item">
          <CalendarDays size={16} />
          <span>{formattedDate}</span>
        </div>

        <div className="system-banner-item">
          <Clock size={16} />
          <span>{formattedTime}</span>
        </div>
      </div>
    </div>
  );
}

export default SystemBanner;