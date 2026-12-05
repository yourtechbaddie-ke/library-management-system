"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://midnight-library-api.onrender.com").replace(/\/$/, "");
type User = { id: number; name: string; email: string; role: string };
type Borrow = { id: number; status: string; requestedAt: string; dueDate?: string | null; returnedAt?: string | null; fineAmount?: string | number; user?: { name: string; email: string }; book?: { title: string; author: string } };
type Booking = { id: number; startAt: string; endAt: string; status: string; purpose?: string | null; user?: { name: string; email: string }; space?: { name: string; location?: string | null } };

const panel: React.CSSProperties = { background: "#172625", border: "1px solid #30423c", borderRadius: 10, padding: 20 };
const input: React.CSSProperties = { width: "100%", background: "#0f1b1b", border: "1px solid #40534a", borderRadius: 6, padding: "11px 12px", color: "#edf0e8", marginTop: 7 };
const button: React.CSSProperties = { border: "1px solid #b48e58", background: "linear-gradient(135deg,#d5b27b,#b9905b)", color: "#17211e", padding: "9px 13px", borderRadius: 5, fontWeight: 700, cursor: "pointer" };

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [borrows, setBorrows] = useState<Borrow[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<"borrows" | "bookings">("borrows");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Sign in with a librarian account to view operational records.");

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const response = await fetch(API + path, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message || `Request failed (${response.status})`);
    return data;
  }, [token]);

  const refresh = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    try {
      const [borrowData, bookingData] = await Promise.all([request("/api/borrow-requests"), request("/api/bookings")]);
      setBorrows(Array.isArray(borrowData) ? borrowData : []);
      setBookings(Array.isArray(bookingData) ? bookingData : []);
      setNotice("Live operational records loaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load records.");
    } finally { setBusy(false); }
  }, [request, token]);

  useEffect(() => { if (token) void refresh(); }, [token, refresh]);

  async function signIn(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const response = await fetch(API + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Sign in failed.");
      if (data.user?.role !== "LIBRARIAN") throw new Error("This dashboard is restricted to librarian accounts.");
      setUser(data.user); setToken(data.access_token); setPassword("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Sign in failed."); }
    finally { setBusy(false); }
  }

  async function updateBorrow(id: number, status: string) {
    setBusy(true);
    try {
      await request(`/api/borrow-requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await refresh();
      setNotice(`Borrow request #${id} updated to ${status}.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update request."); }
    finally { setBusy(false); }
  }

  function signOut() { setToken(""); setUser(null); setBorrows([]); setBookings([]); setNotice("You have signed out."); }

  const money = (value?: string | number) => `KES ${Number(value || 0).toFixed(2)}`;
  const date = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
  const statuses = ["REQUESTED", "APPROVED", "REJECTED", "BORROWED", "RETURNED"];

  return <main style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 80% 0%,#263b35 0,transparent 35%),#0c1516", color: "#edf0e8", fontFamily: "'DM Sans',Arial,sans-serif", padding: "28px clamp(16px,4vw,58px)" }}>
    <div style={{ maxWidth: 1300, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, borderBottom: "1px solid #293a38", paddingBottom: 20, marginBottom: 30 }}>
        <div><a href="/" style={{ color: "#d2ad72", textDecoration: "none", fontSize: 12 }}>← Midnight Library</a><h1 style={{ font: "600 34px Georgia,serif", margin: "12px 0 4px" }}>Library operations</h1><p style={{ color: "#9baaa2", margin: 0, fontSize: 12 }}>Borrow tracking · Space bookings · Librarian workspace</p></div>
        {user && <div style={{ textAlign: "right" }}><b style={{ display: "block", fontSize: 12 }}>{user.name}</b><small style={{ color: "#d2ad72", letterSpacing: 1 }}>{user.role}</small><div><button onClick={signOut} style={{ ...button, marginTop: 8 }}>Sign out</button></div></div>}
      </header>

      {!user ? <form onSubmit={signIn} style={{ ...panel, maxWidth: 430, margin: "50px auto" }}>
        <small style={{ color: "#d2ad72", letterSpacing: 2 }}>LIBRARIAN ACCESS</small><h2 style={{ font: "28px Georgia,serif", margin: "10px 0" }}>Sign in to continue</h2>
        <label style={{ display: "block", fontSize: 12, marginTop: 18 }}>Email<input style={input} type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label style={{ display: "block", fontSize: 12, marginTop: 14 }}>Password<input style={input} type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={busy} type="submit" style={{ ...button, width: "100%", marginTop: 20 }}>{busy ? "Signing in…" : "Open operations dashboard"}</button>
      </form> : <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12, marginBottom: 22 }}>
          {[["Borrow requests", borrows.length], ["Pending requests", borrows.filter(x => x.status === "REQUESTED").length], ["Active loans", borrows.filter(x => x.status === "BORROWED").length], ["Space bookings", bookings.length], ["Outstanding fines", money(borrows.reduce((n, x) => n + Number(x.fineAmount || 0), 0))]].map(([label, value]) => <article key={label} style={panel}><small style={{ color: "#9baaa2", letterSpacing: 1 }}>{label}</small><div style={{ font: "26px Georgia,serif", color: "#ebc98f", marginTop: 8 }}>{value}</div></article>)}
        </div>
        <nav style={{ display: "flex", gap: 8, marginBottom: 15 }}>
          <button onClick={() => setTab("borrows")} style={{ ...button, opacity: tab === "borrows" ? 1 : .55 }}>Borrow requests</button>
          <button onClick={() => setTab("bookings")} style={{ ...button, opacity: tab === "bookings" ? 1 : .55 }}>Space bookings</button>
          <button onClick={() => void refresh()} disabled={busy} style={{ ...button, marginLeft: "auto", background: "#1b2b29", color: "#e7dfce", borderColor: "#43534b" }}>↻ Refresh</button>
        </nav>
        <section style={{ ...panel, overflowX: "auto" }}>
          {tab === "borrows" ? <>
            <h2 style={{ font: "23px Georgia,serif", marginTop: 0 }}>Borrow request register</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760, fontSize: 12 }}><thead><tr>{["Book", "Patron", "Requested", "Due date", "Fine", "Status / action"].map(x => <th key={x} style={{ textAlign: "left", color: "#d2ad72", padding: 11, borderBottom: "1px solid #40534a" }}>{x}</th>)}</tr></thead><tbody>
              {borrows.map(item => <tr key={item.id}><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}><b>{item.book?.title || "Book record"}</b><div style={{ color: "#9baaa2", marginTop: 4 }}>{item.book?.author}</div></td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{item.user?.name}<div style={{ color: "#9baaa2" }}>{item.user?.email}</div></td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{date(item.requestedAt)}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{date(item.dueDate)}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{money(item.fineAmount)}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}><select aria-label={`Update status for request ${item.id}`} disabled={busy} value={item.status} onChange={e => void updateBorrow(item.id, e.target.value)} style={{ ...input, width: 145, margin: 0 }}>{statuses.map(s => <option key={s}>{s}</option>)}</select></td></tr>)}
              {!borrows.length && <tr><td colSpan={6} style={{ padding: 24, color: "#9baaa2", textAlign: "center" }}>No borrow requests have been submitted yet.</td></tr>}
            </tbody></table>
          </> : <>
            <h2 style={{ font: "23px Georgia,serif", marginTop: 0 }}>Space booking register</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700, fontSize: 12 }}><thead><tr>{["Space", "Patron", "Start", "End", "Purpose", "Status"].map(x => <th key={x} style={{ textAlign: "left", color: "#d2ad72", padding: 11, borderBottom: "1px solid #40534a" }}>{x}</th>)}</tr></thead><tbody>
              {bookings.map(item => <tr key={item.id}><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}><b>{item.space?.name || "Space"}</b><div style={{ color: "#9baaa2" }}>{item.space?.location}</div></td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{item.user?.name}<div style={{ color: "#9baaa2" }}>{item.user?.email}</div></td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{date(item.startAt)}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{date(item.endAt)}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{item.purpose || "—"}</td><td style={{ padding: 12, borderBottom: "1px solid #293a38" }}>{item.status}</td></tr>)}
              {!bookings.length && <tr><td colSpan={6} style={{ padding: 24, color: "#9baaa2", textAlign: "center" }}>No space bookings have been submitted yet.</td></tr>}
            </tbody></table>
          </>}
        </section>
      </>}
      <p role="status" aria-live="polite" style={{ color: "#d2ad72", fontSize: 12, marginTop: 18 }}>{notice}</p>
      <footer style={{ color: "#71827a", fontSize: 10, marginTop: 42, borderTop: "1px solid #293a38", paddingTop: 18 }}>MIDNIGHT LIBRARY · STAFF OPERATIONS · AUTHENTICATED ACCESS ONLY</footer>
    </div>
  </main>;
}
