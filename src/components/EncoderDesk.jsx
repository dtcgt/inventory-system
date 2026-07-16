import { useEffect, useState } from "react";
import {
  collection, deleteDoc, doc, onSnapshot, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default function EncoderDesk() {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [pendingIn, setPendingIn] = useState([]);
  const [pendingOut, setPendingOut] = useState([]);
  const [recentIn, setRecentIn] = useState([]);
  const [recentOut, setRecentOut] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [encoderName, setEncoderName] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatSafe, setNewCatSafe] = useState(10);
  const [newMatName, setNewMatName] = useState({});
  const [armed, setArmed] = useState({});

  useEffect(() => {
    const u1 = onSnapshot(collection(db, "categories"), s => setCategories(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(collection(db, "materials"), s => setMaterials(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u3 = onSnapshot(query(collection(db, "inEntries"), where("status", "==", "pending")), s => setPendingIn(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u4 = onSnapshot(query(collection(db, "outEntries"), where("status", "==", "pending")), s => setPendingOut(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u5 = onSnapshot(query(collection(db, "inEntries"), where("status", "==", "approved")), s => setRecentIn(s.docs.map(d => ({ id: d.id, kind: "IN", ...d.data() }))));
    const u6 = onSnapshot(query(collection(db, "outEntries"), where("status", "==", "approved")), s => setRecentOut(s.docs.map(d => ({ id: d.id, kind: "OUT", ...d.data() }))));
    return () => { u1(); u2(); u3(); u4(); u5(); u6(); };
  }, []);

  const recent = [...recentIn, ...recentOut]
    .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
    .slice(0, 25);

  function draftFor(e) { return drafts[e.id] || {}; }
  function setDraftField(id, field, value) {
    setDrafts(prev => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }));
  }
  function catName(id) { return categories.find(c => c.id === id)?.name || ""; }
  function matName(id) { return materials.find(m => m.id === id)?.name || ""; }

  async function updateInStock(entry) {
    if (!encoderName.trim()) { alert("Enter your Encoder Name before updating stock"); return; }
    const d = draftFor(entry);
    const materialId = d.materialId ?? entry.materialId;
    const qty = Number(d.qtyReceived ?? entry.qtyReceived) || 0;
    await runTransaction(db, async (tx) => {
      const matRef = doc(db, "materials", materialId);
      const matSnap = await tx.get(matRef);
      const currentQty = matSnap.exists() ? (matSnap.data().qty || 0) : 0;
      tx.update(matRef, { qty: currentQty + qty });
      tx.update(doc(db, "inEntries", entry.id), {
        dateTime: d.dateTime ?? entry.dateTime,
        po: d.po ?? entry.po,
        categoryId: d.categoryId ?? entry.categoryId,
        categoryName: catName(d.categoryId ?? entry.categoryId),
        materialId, materialName: matName(materialId),
        qtyReceived: qty,
        supplier: d.supplier ?? entry.supplier,
        deliveryDocu: d.deliveryDocu ?? entry.deliveryDocu,
        batchLot: d.batchLot ?? entry.batchLot,
        receivedBy: d.receivedBy ?? entry.receivedBy,
        status: "approved",
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
        updatedByName: encoderName.trim()
      });
    });
  }

  async function updateOutStock(entry) {
    if (!encoderName.trim()) { alert("Enter your Encoder Name before updating stock"); return; }
    const d = draftFor(entry);
    const materialId = d.materialId ?? entry.materialId;
    const qty = Number(d.qty ?? entry.qty) || 0;
    await runTransaction(db, async (tx) => {
      const matRef = doc(db, "materials", materialId);
      const matSnap = await tx.get(matRef);
      const currentQty = matSnap.exists() ? (matSnap.data().qty || 0) : 0;
      tx.update(matRef, { qty: Math.max(0, currentQty - qty) });
      tx.update(doc(db, "outEntries", entry.id), {
        dateTime: d.dateTime ?? entry.dateTime,
        requestOrderNo: d.requestOrderNo ?? entry.requestOrderNo,
        categoryId: d.categoryId ?? entry.categoryId,
        categoryName: catName(d.categoryId ?? entry.categoryId),
        materialId, materialName: matName(materialId),
        qty,
        purpose: d.purpose ?? entry.purpose,
        requestedBy: d.requestedBy ?? entry.requestedBy,
        releasedBy: d.releasedBy ?? entry.releasedBy,
        status: "approved",
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
        updatedByName: encoderName.trim()
      });
    });
  }

  async function addCategory() {
    const name = newCatName.trim().toUpperCase();
    if (!name) return;
    await setDoc(doc(db, "categories", slug(name)), { name, safeStock: Number(newCatSafe) || 0 });
    setNewCatName(""); setNewCatSafe(10);
  }
  async function saveCategory(cat, name, safeStock) {
    await updateDoc(doc(db, "categories", cat.id), { name: name.trim().toUpperCase(), safeStock: Number(safeStock) || 0 });
  }
  async function removeCategory(cat) {
    const mats = materials.filter(m => m.categoryId === cat.id);
    await Promise.all(mats.map(m => deleteDoc(doc(db, "materials", m.id))));
    await deleteDoc(doc(db, "categories", cat.id));
  }
  async function addMaterial(cat) {
    const name = (newMatName[cat.id] || "").trim();
    if (!name) return;
    await setDoc(doc(db, "materials", `${cat.id}__${slug(name)}`), { name, categoryId: cat.id, qty: 0 }, { merge: true });
    setNewMatName(prev => ({ ...prev, [cat.id]: "" }));
  }
  async function saveMaterial(mat, name) {
    await updateDoc(doc(db, "materials", mat.id), { name: name.trim() });
  }
  async function removeMaterial(mat) {
    await deleteDoc(doc(db, "materials", mat.id));
  }
  function arm(key, onConfirm) {
    if (armed[key]) {
      onConfirm();
      setArmed(prev => ({ ...prev, [key]: false }));
    } else {
      setArmed(prev => ({ ...prev, [key]: true }));
      setTimeout(() => setArmed(prev => ({ ...prev, [key]: false })), 4000);
    }
  }

  return (
    <div>
      <div className="note-box"><b>Encoder Desk.</b> Review and edit entries submitted by users, then hit <b>Update Stock</b> to post them into overall stock. Nothing on the Overview tab changes until it's updated here.</div>

      <div className="form-card" style={{ marginBottom: 18 }}>
        <div className="field" style={{ maxWidth: 340 }}>
          <label>Encoder Name (recorded on every Update Stock action)</label>
          <input value={encoderName} onChange={e => setEncoderName(e.target.value)} placeholder="Your name" />
        </div>
      </div>

      <div className="section-title">Pending IN Entries ({pendingIn.length})</div>
      <div className="log-scroll"><table className="log-table">
        <thead><tr><th>Date/Time</th><th>Filled Out By</th><th>PO#</th><th>Category</th><th>Material</th><th>Qty Rec.</th><th>Supplier</th><th>Delivery Doc</th><th>Batch/Lot</th><th>Received By</th><th></th></tr></thead>
        <tbody>
          {pendingIn.length === 0 && <tr><td colSpan="11" className="empty-note">Nothing pending.</td></tr>}
          {pendingIn.map(e => {
            const d = draftFor(e);
            const catId = d.categoryId ?? e.categoryId;
            const matsForCat = materials.filter(m => m.categoryId === catId);
            return (
              <tr key={e.id}>
                <td><input className="edit-field" type="datetime-local" value={d.dateTime ?? e.dateTime} onChange={ev => setDraftField(e.id, "dateTime", ev.target.value)} /></td>
                <td>{e.submittedByName || "—"}</td>
                <td><input className="edit-field" value={d.po ?? e.po ?? ""} onChange={ev => setDraftField(e.id, "po", ev.target.value)} /></td>
                <td>
                  <select className="edit-field" value={catId} onChange={ev => { setDraftField(e.id, "categoryId", ev.target.value); setDraftField(e.id, "materialId", ""); }}>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </td>
                <td>
                  <select className="edit-field" value={d.materialId ?? e.materialId} onChange={ev => setDraftField(e.id, "materialId", ev.target.value)}>
                    {matsForCat.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </td>
                <td><input className="edit-field" style={{ width: 70 }} type="number" min="0" value={d.qtyReceived ?? e.qtyReceived} onChange={ev => setDraftField(e.id, "qtyReceived", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.supplier ?? e.supplier ?? ""} onChange={ev => setDraftField(e.id, "supplier", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.deliveryDocu ?? e.deliveryDocu ?? ""} onChange={ev => setDraftField(e.id, "deliveryDocu", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.batchLot ?? e.batchLot ?? ""} onChange={ev => setDraftField(e.id, "batchLot", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.receivedBy ?? e.receivedBy ?? ""} onChange={ev => setDraftField(e.id, "receivedBy", ev.target.value)} /></td>
                <td><button className="btn btn-approve" onClick={() => updateInStock(e)}>Update Stock</button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>

      <div className="section-title">Pending OUT Entries ({pendingOut.length})</div>
      <div className="log-scroll"><table className="log-table">
        <thead><tr><th>Date/Time</th><th>Filled Out By</th><th>Request #</th><th>Category</th><th>Material</th><th>Qty</th><th>Purpose</th><th>Requested By</th><th>Released By</th><th></th></tr></thead>
        <tbody>
          {pendingOut.length === 0 && <tr><td colSpan="10" className="empty-note">Nothing pending.</td></tr>}
          {pendingOut.map(e => {
            const d = draftFor(e);
            const catId = d.categoryId ?? e.categoryId;
            const matsForCat = materials.filter(m => m.categoryId === catId);
            return (
              <tr key={e.id}>
                <td><input className="edit-field" type="datetime-local" value={d.dateTime ?? e.dateTime} onChange={ev => setDraftField(e.id, "dateTime", ev.target.value)} /></td>
                <td>{e.submittedByName || "—"}</td>
                <td><input className="edit-field" value={d.requestOrderNo ?? e.requestOrderNo ?? ""} onChange={ev => setDraftField(e.id, "requestOrderNo", ev.target.value)} /></td>
                <td>
                  <select className="edit-field" value={catId} onChange={ev => { setDraftField(e.id, "categoryId", ev.target.value); setDraftField(e.id, "materialId", ""); }}>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </td>
                <td>
                  <select className="edit-field" value={d.materialId ?? e.materialId} onChange={ev => setDraftField(e.id, "materialId", ev.target.value)}>
                    {matsForCat.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </td>
                <td><input className="edit-field" style={{ width: 70 }} type="number" min="0" value={d.qty ?? e.qty} onChange={ev => setDraftField(e.id, "qty", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.purpose ?? e.purpose ?? ""} onChange={ev => setDraftField(e.id, "purpose", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.requestedBy ?? e.requestedBy ?? ""} onChange={ev => setDraftField(e.id, "requestedBy", ev.target.value)} /></td>
                <td><input className="edit-field" value={d.releasedBy ?? e.releasedBy ?? ""} onChange={ev => setDraftField(e.id, "releasedBy", ev.target.value)} /></td>
                <td><button className="btn btn-approve" onClick={() => updateOutStock(e)}>Update Stock</button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>

      <div className="section-title">Recently Updated to Stock</div>
      <div className="log-scroll"><table className="log-table">
        <thead><tr><th>Updated At</th><th>Type</th><th>Category</th><th>Material</th><th>Qty Change</th><th>Filled Out By</th><th>Encoded By</th></tr></thead>
        <tbody>
          {recent.length === 0 && <tr><td colSpan="7" className="empty-note">Nothing updated yet.</td></tr>}
          {recent.map(e => (
            <tr key={e.kind + e.id}>
              <td>{e.updatedAt?.toDate ? e.updatedAt.toDate().toLocaleString() : "—"}</td>
              <td><span className={e.kind === "IN" ? "tag-in" : "tag-out"}>{e.kind}</span></td>
              <td>{e.categoryName}</td>
              <td>{e.materialName}</td>
              <td>{e.kind === "IN" ? "+" + e.qtyReceived : "−" + e.qty}</td>
              <td>{e.submittedByName || "—"}</td>
              <td>{e.updatedByName || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <div className="section-title">Manage Categories & Materials</div>
      <div className="form-card">
        <div className="form-grid">
          <div className="field"><label>New Category Name</label><input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="e.g. ELECTRICAL" /></div>
          <div className="field"><label>Safe Stock Minimum</label><input type="number" min="0" value={newCatSafe} onChange={e => setNewCatSafe(e.target.value)} /></div>
        </div>
        <div className="form-actions"><button className="btn btn-primary" onClick={addCategory}>+ Add Category</button></div>
      </div>

      {categories.map(cat => (
        <CategoryManageCard
          key={cat.id}
          cat={cat}
          mats={materials.filter(m => m.categoryId === cat.id)}
          onSaveCategory={(name, safe) => saveCategory(cat, name, safe)}
          onDeleteCategory={() => arm("cat_" + cat.id, () => removeCategory(cat))}
          catDeleteArmed={!!armed["cat_" + cat.id]}
          onAddMaterial={() => addMaterial(cat)}
          newMatValue={newMatName[cat.id] || ""}
          onNewMatChange={v => setNewMatName(prev => ({ ...prev, [cat.id]: v }))}
          onSaveMaterial={saveMaterial}
          onDeleteMaterial={mat => arm("mat_" + mat.id, () => removeMaterial(mat))}
          armed={armed}
        />
      ))}
    </div>
  );
}

function CategoryManageCard({ cat, mats, onSaveCategory, onDeleteCategory, catDeleteArmed, onAddMaterial, newMatValue, onNewMatChange, onSaveMaterial, onDeleteMaterial, armed }) {
  const [name, setName] = useState(cat.name);
  const [safe, setSafe] = useState(cat.safeStock);
  return (
    <div className="manage-cat-card">
      <div className="manage-cat-head">
        <input className="manage-cat-name" value={name} onChange={e => setName(e.target.value)} />
        <label className="manage-safe-label">Safe stock<input className="manage-safe-input" type="number" min="0" value={safe} onChange={e => setSafe(e.target.value)} /></label>
        <button className="btn btn-ghost btn-sm" onClick={() => onSaveCategory(name, safe)}>Save Category</button>
        <button className={`btn btn-danger btn-sm ${catDeleteArmed ? "confirm-armed" : ""}`} onClick={onDeleteCategory}>
          {catDeleteArmed ? "Confirm Delete?" : "Delete Category"}
        </button>
      </div>
      <div className="manage-mat-list">
        {mats.length === 0 && <div className="empty-note">No materials in this category yet.</div>}
        {mats.map(m => (
          <MaterialManageRow
            key={m.id}
            mat={m}
            onSave={onSaveMaterial}
            onDelete={() => onDeleteMaterial(m)}
            armed={!!armed["mat_" + m.id]}
          />
        ))}
      </div>
      <div className="manage-add-mat">
        <input className="new-mat-input" placeholder="New material name" value={newMatValue} onChange={e => onNewMatChange(e.target.value)} />
        <button className="btn btn-primary btn-sm" onClick={onAddMaterial}>+ Add Material</button>
      </div>
    </div>
  );
}

function MaterialManageRow({ mat, onSave, onDelete, armed }) {
  const [name, setName] = useState(mat.name);
  return (
    <div className="manage-mat-row">
      <input className="manage-mat-name" value={name} onChange={e => setName(e.target.value)} />
      <span className="manage-mat-qty">{mat.qty || 0} in stock</span>
      <button className="btn btn-ghost btn-sm" onClick={() => onSave(mat, name)}>Save</button>
      <button className={`btn btn-danger btn-sm ${armed ? "confirm-armed" : ""}`} onClick={onDelete}>
        {armed ? "Confirm Delete?" : "Delete"}
      </button>
    </div>
  );
}
