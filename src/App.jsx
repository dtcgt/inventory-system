import { useState } from "react";
import { useAuth } from "./AuthContext";
import Login from "./components/Login";
import Topbar from "./components/Topbar";
import Overview from "./components/Overview";
import InStockForm from "./components/InStockForm";
import OutStockForm from "./components/OutStockForm";
import EncoderDesk from "./components/EncoderDesk";

export default function App() {
  const { user, role, loading } = useAuth();
  const [tab, setTab] = useState("overview");

  if (loading) {
    return <div className="empty-note" style={{ padding: 80 }}>Loading…</div>;
  }
  if (!user) {
    return <Login />;
  }

  const tabs = [
    ["overview", "Overview"],
    ["in", "IN Stocks"],
    ["out", "OUT Stocks"],
    ...(role === "encoder" ? [["encoder", "Encoder Desk"]] : [])
  ];
  const activeTab = tabs.some(([id]) => id === tab) ? tab : "overview";

  return (
    <div>
      <Topbar />
      <div className="tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={`tab-btn ${activeTab === id ? "active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="wrap">
        {activeTab === "overview" && <Overview />}
        {activeTab === "in" && <InStockForm />}
        {activeTab === "out" && <OutStockForm />}
        {activeTab === "encoder" && role === "encoder" && <EncoderDesk />}
      </div>
    </div>
  );
}
