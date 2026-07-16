import { useEffect, useState } from "react";
import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";

function nowLocal() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function defaultForm() {
  return { dateTime: nowLocal(), submittedByName: "", po: "", materialId: "", qtyReceived: "", supplier: "", deliveryDocu: "", batchLot: "", receivedBy: "" };
}

export default function InStockForm() {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [catId, setCatId] = useState("");
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState(defaultForm());

  useEffect(() => {
    const u1 = onSnapshot(collection(db, "categories"), s => {
      const list = s.docs.map(d => ({ id: d.id, ...d.data() }));
      setCategories(list);
      setCatId(prev => prev || (list[0] ? list[0].id : ""));
    });
    const u2 = onSnapshot(collection(db, "materials"), s => setMaterials(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u3 = onSnapshot(query(collection(db, "inEntries"), orderBy("dateTime", "desc"), limit(40)), s =>
      setEntries(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    return () => { u1(); u2(); u3(); };
  }, []);

  const matsForCat = materials.filter(m => m.categoryId === catId);

  async function submit(e) {
    e.preventDefault();
    if (!form.materialId) { alert("Choose a material"); return; }
    const mat = materials.find(m => m.id === form.materialId);
    const cat = categories.find(c => c.id === catId);
    await addDoc(collection(db, "inEntries"), {
      dateTime: form.dateTime,
      submittedByName: form.submittedByName,
      po: form.po,
      categoryId: catId,
      categoryName: cat?.name || "",
      materialId: form.materialId,
      materialName: mat?.name || "",
      qtyReceived: Number(form.qtyReceived) || 0,
      supplier: form.supplier,
      deliveryDocu: form.deliveryDocu,
      batchLot: form.batchLot,
      receivedBy: form.receivedBy,
      status: "pending",
      submittedBy: user.uid,
      submittedAt: serverTimestamp()
    });
    setForm(defaultForm());
  }

  return (
    <div>
      <div className="section-title">Log Incoming Materials <span className="tag-in">· IN</span></div>
      <form className="form-card" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date & Time of Arrival">
            <input type="datetime-local" required value={form.dateTime} onChange={e => setForm({ ...form, dateTime: e.target.value })} />
          </Field>
          <Field label="Your Name (filling out this form)">
            <input required value={form.submittedByName} onChange={e => setForm({ ...form, submittedByName: e.target.value })} />
          </Field>
          <Field label="Purchase Order #">
            <input value={form.po} onChange={e => setForm({ ...form, po: e.target.value })} />
          </Field>
          <Field label="Item Specification (Category)">
            <select value={catId} onChange={e => { setCatId(e.target.value); setForm({ ...form, materialId: "" }); }}>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Material Description">
            <select required value={form.materialId} onChange={e => setForm({ ...form, materialId: e.target.value })}>
              <option value="">Select material</option>
              {matsForCat.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Quantity Received">
            <input type="number" min="0" required value={form.qtyReceived} onChange={e => setForm({ ...form, qtyReceived: e.target.value })} />
          </Field>
          <Field label="Supplier Name">
            <input value={form.supplier} onChange={e => setForm({ ...form, supplier: e.target.value })} />
          </Field>
          <Field label="Delivery Document #">
            <input value={form.deliveryDocu} onChange={e => setForm({ ...form, deliveryDocu: e.target.value })} />
          </Field>
          <Field label="Batch / Lot Number">
            <input value={form.batchLot} onChange={e => setForm({ ...form, batchLot: e.target.value })} />
          </Field>
          <Field label="Received By">
            <input required value={form.receivedBy} onChange={e => setForm({ ...form, receivedBy: e.target.value })} />
          </Field>
        </div>
        <div className="form-actions"><button className="btn btn-primary" type="submit">Submit IN Entry</button></div>
      </form>

      <div className="section-title">Recent IN Submissions</div>
      <div className="log-scroll">
        <table className="log-table">
          <thead>
            <tr><th>Date/Time</th><th>Filled Out By</th><th>PO#</th><th>Category</th><th>Material</th><th>Qty Rec.</th><th>Supplier</th><th>Delivery Doc</th><th>Batch/Lot</th><th>Received By</th><th>Status</th></tr>
          </thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan="11" className="empty-note">No IN entries yet.</td></tr>}
            {entries.map(e => (
              <tr key={e.id}>
                <td>{e.dateTime}</td>
                <td>{e.submittedByName || "—"}</td>
                <td>{e.po || "—"}</td>
                <td>{e.categoryName}</td>
                <td>{e.materialName}</td>
                <td>{e.qtyReceived}</td>
                <td>{e.supplier || "—"}</td>
                <td>{e.deliveryDocu || "—"}</td>
                <td>{e.batchLot || "—"}</td>
                <td>{e.receivedBy || "—"}</td>
                <td>{e.status === "approved" ? <span className="badge-approved">Updated</span> : <span className="badge-pending">Pending</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return <div className="field"><label>{label}</label>{children}</div>;
}
