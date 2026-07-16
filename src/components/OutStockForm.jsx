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
  return { dateTime: nowLocal(), submittedByName: "", requestOrderNo: "", materialId: "", qty: "", purpose: "", requestedBy: "", releasedBy: "" };
}

export default function OutStockForm() {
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
    const u3 = onSnapshot(query(collection(db, "outEntries"), orderBy("dateTime", "desc"), limit(40)), s =>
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
    await addDoc(collection(db, "outEntries"), {
      dateTime: form.dateTime,
      submittedByName: form.submittedByName,
      requestOrderNo: form.requestOrderNo,
      categoryId: catId,
      categoryName: cat?.name || "",
      materialId: form.materialId,
      materialName: mat?.name || "",
      qty: Number(form.qty) || 0,
      purpose: form.purpose,
      requestedBy: form.requestedBy,
      releasedBy: form.releasedBy,
      status: "pending",
      submittedBy: user.uid,
      submittedAt: serverTimestamp()
    });
    setForm(defaultForm());
  }

  return (
    <div>
      <div className="section-title">Log Outgoing Materials <span className="tag-out">· OUT</span></div>
      <form className="form-card" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date & Time of Release">
            <input type="datetime-local" required value={form.dateTime} onChange={e => setForm({ ...form, dateTime: e.target.value })} />
          </Field>
          <Field label="Your Name (filling out this form)">
            <input required value={form.submittedByName} onChange={e => setForm({ ...form, submittedByName: e.target.value })} />
          </Field>
          <Field label="Request Order #">
            <input value={form.requestOrderNo} onChange={e => setForm({ ...form, requestOrderNo: e.target.value })} />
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
          <Field label="Quantity">
            <input type="number" min="0" required value={form.qty} onChange={e => setForm({ ...form, qty: e.target.value })} />
          </Field>
          <Field label="Purpose">
            <input value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })} placeholder="Site use — Bldg A framing" />
          </Field>
          <Field label="Requested By">
            <input required value={form.requestedBy} onChange={e => setForm({ ...form, requestedBy: e.target.value })} />
          </Field>
          <Field label="Released By">
            <input required value={form.releasedBy} onChange={e => setForm({ ...form, releasedBy: e.target.value })} />
          </Field>
        </div>
        <div className="form-actions"><button className="btn btn-primary" type="submit">Submit OUT Entry</button></div>
      </form>

      <div className="section-title">Recent OUT Submissions</div>
      <div className="log-scroll">
        <table className="log-table">
          <thead>
            <tr><th>Date/Time</th><th>Filled Out By</th><th>Request #</th><th>Category</th><th>Material</th><th>Qty</th><th>Purpose</th><th>Requested By</th><th>Released By</th><th>Status</th></tr>
          </thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan="10" className="empty-note">No OUT entries yet.</td></tr>}
            {entries.map(e => (
              <tr key={e.id}>
                <td>{e.dateTime}</td>
                <td>{e.submittedByName || "—"}</td>
                <td>{e.requestOrderNo || "—"}</td>
                <td>{e.categoryName}</td>
                <td>{e.materialName}</td>
                <td>{e.qty}</td>
                <td>{e.purpose || "—"}</td>
                <td>{e.requestedBy || "—"}</td>
                <td>{e.releasedBy || "—"}</td>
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
