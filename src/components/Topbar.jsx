import { useAuth } from "../AuthContext";

export default function Topbar() {
  const { user, role, logout } = useAuth();
  return (
    <div className="topbar">
      <div className="brand">
        <div className="brand-mark">WH</div>
        <div>
          <h1>Warehouse Inventory Control</h1>
          <span>MATERIALS MANIFEST &middot; LIVE STOCK LEDGER</span>
        </div>
      </div>
      <div className="user-chip">
        <span>{user.email}</span>
        <span className={`role-badge ${role === "encoder" ? "role-encoder" : "role-user"}`}>
          {role === "encoder" ? "Encoder" : "User"}
        </span>
        <button className="btn btn-ghost btn-sm" onClick={logout}>Log Out</button>
      </div>
    </div>
  );
}
