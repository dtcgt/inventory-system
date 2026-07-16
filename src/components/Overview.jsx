import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";

export default function Overview() {
  const [categories, setCategories] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [inQty, setInQty] = useState(0);
  const [outQty, setOutQty] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const u1 = onSnapshot(collection(db, "categories"), snap =>
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const u2 = onSnapshot(collection(db, "materials"), snap =>
      setMaterials(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    const u3 = onSnapshot(query(collection(db, "inEntries"), where("status", "==", "approved")), snap =>
      setInQty(snap.docs.reduce((s, d) => s + (d.data().qtyReceived || 0), 0))
    );
    const u4 = onSnapshot(query(collection(db, "outEntries"), where("status", "==", "approved")), snap =>
      setOutQty(snap.docs.reduce((s, d) => s + (d.data().qty || 0), 0))
    );
    return () => { u1(); u2(); u3(); u4(); };
  }, []);

  const totalUnits = materials.reduce((s, m) => s + (m.qty || 0), 0);
  const safeByCat = Object.fromEntries(categories.map(c => [c.id, c.safeStock]));
  const lowCount = materials.filter(m => (m.qty || 0) <= (safeByCat[m.categoryId] ?? 0)).length;

  const q = search.toLowerCase();
  const groups = categories
    .map(cat => ({
      cat,
      mats: materials
        .filter(m => m.categoryId === cat.id)
        .filter(m => m.name.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q))
    }))
    .filter(g => !q || g.mats.length > 0);

  return (
    <div>
      <div className="note-box">
        <b>Live Firebase ledger.</b> Users submit IN and OUT entries, but nothing changes here until an Encoder reviews and updates it from the Encoder Desk.
      </div>
      <div className="stat-row">
        <Stat label="Categories" value={categories.length} />
        <Stat label="IN Stocks Qty" value={inQty} />
        <Stat label="OUT Stocks Qty" value={outQty} />
        <Stat label="Total Units On Hand" value={totalUnits} />
        <Stat label="Need Reorder" value={lowCount} warn={lowCount > 0} />
      </div>
      <input
        className="searchbar"
        placeholder="Search a material or category…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />
      <div className="section-title">Stock by Category</div>
      {groups.length === 0 && <div className="empty-note">No materials match your search.</div>}
      {groups.map(({ cat, mats }) => {
        const catTotal = materials.filter(m => m.categoryId === cat.id).reduce((s, m) => s + (m.qty || 0), 0);
        return (
          <div className="cat-card" key={cat.id}>
            <div className="cat-head">
              <div className="cat-head-left">
                <h3>{cat.name}</h3>
                <span className="cat-badge">{materials.filter(m => m.categoryId === cat.id).length} SKUs</span>
                <span className="cat-total">TOTAL QTY: {catTotal}</span>
              </div>
              <span className="cat-safe">SAFE STOCK: {cat.safeStock}</span>
            </div>
            <div className="cat-body">
              {mats.map(m => {
                const qty = m.qty || 0;
                const low = qty <= cat.safeStock;
                const pct = Math.min(100, Math.round((qty / (cat.safeStock * 2 || 1)) * 100));
                const color = low ? "var(--red)" : qty <= cat.safeStock * 1.4 ? "var(--amber)" : "var(--green)";
                return (
                  <div className="mat-row" key={m.id}>
                    <div className="mat-name">{m.name}</div>
                    <div className="mat-qty">{qty}</div>
                    <div className="mat-safe">min {cat.safeStock}</div>
                    <div className="gauge"><div className="gauge-fill" style={{ width: pct + "%", background: color }} /></div>
                    <div className="status-cell">
                      {low ? <span className="stamp">BUY NOW</span> : <span className="status-pill status-ok">OK</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Stat({ label, value, warn }) {
  return (
    <div className={`stat-card ${warn ? "warn" : ""}`}>
      <div className="num">{value}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}
