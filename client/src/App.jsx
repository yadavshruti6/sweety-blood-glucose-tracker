import { useCallback, useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api, SLOTS } from './api.js';

const today = () => new Date().toISOString().slice(0, 10);

function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try {
      const data = await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: form });
      localStorage.setItem('sweety-token', data.token);
      localStorage.setItem('sweety-user', JSON.stringify(data.user));
      onAuth(data.token, data.user);
    } catch (err) { setError(err.message); }
  };
  return (
    <main className="card narrow">
      <h1>🍬 Sweety</h1>
      <p className="muted">Your blood glucose tracker — up to 4 readings a day, with daily and monthly reports.</p>
      <form onSubmit={submit}>
        {mode === 'register' && <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}
        <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">{mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
      </button>
      <p className="muted small">Demo account (after seeding): demo@sweety.app / demo1234</p>
    </main>
  );
}

function ReportCard({ title, report }) {
  return (
    <section className="card">
      <h3>{title}</h3>
      <p className="muted small">{report.from} → {report.to}</p>
      {report.count === 0 ? <p className="muted">No readings in this period yet. Add one above to get started 🌱</p> : (
        <div className="stats">
          <div><span>{report.count}</span><small>Readings</small></div>
          <div><span>{report.highest}</span><small>Highest mg/dl</small></div>
          <div><span>{report.lowest}</span><small>Lowest mg/dl</small></div>
          <div><span>{report.average}</span><small>Average mg/dl</small></div>
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('sweety-token'));
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('sweety-user') || 'null'));
  const [date, setDate] = useState(today());
  const [readings, setReadings] = useState([]);
  const [reports, setReports] = useState(null);
  const [form, setForm] = useState({ slot: 'morning', value: '' });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [r, rep] = await Promise.all([
        api(`/readings?date=${date}`, { token }),
        api(`/reports?date=${date}`, { token }),
      ]);
      setReadings(r.readings); setReports(rep.reports);
    } catch (err) { setError(err.message); }
  }, [token, date]);
  useEffect(() => { load(); }, [load]);

  if (!token) return <AuthForm onAuth={(t, u) => { setToken(t); setUser(u); }} />;

  const submit = async (e) => {
    e.preventDefault(); setError(''); setNotice('');
    const body = { date, slot: form.slot, value: form.value === '' ? '' : Number(form.value) };
    try {
      if (editing) await api(`/readings/${editing}`, { method: 'PUT', body, token });
      else await api('/readings', { method: 'POST', body, token });
      setForm({ slot: 'morning', value: '' }); setEditing(null);
      setNotice(editing ? 'Reading updated.' : 'Reading saved.');
      load();
    } catch (err) { setError(err.message); }
  };
  const remove = async (id) => { try { await api(`/readings/${id}`, { method: 'DELETE', token }); load(); } catch (err) { setError(err.message); } };
  const logout = () => { localStorage.removeItem('sweety-token'); localStorage.removeItem('sweety-user'); setToken(null); setUser(null); };

  const chartData = (reports?.monthToDate.readings || []).map((r) => ({ name: `${r.date.slice(5)} ${r.slotLabel.split(' ')[0]}`, value: r.value }));

  return (
    <main className="wrap">
      <header>
        <h1>🍬 Sweety</h1>
        <div><span className="muted">Hi, {user?.name}</span> <button className="link" onClick={logout}>Log out</button></div>
      </header>

      <section className="card">
        <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
        <form className="row" onSubmit={submit}>
          <label>Date<input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>Time slot
            <select value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })}>
              {SLOTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
          <label>Value (mg/dl)<input type="number" step="1" placeholder="e.g. 120" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></label>
          <button className="primary">{editing ? 'Save changes' : 'Add reading'}</button>
          {editing && <button type="button" className="link" onClick={() => { setEditing(null); setForm({ slot: 'morning', value: '' }); }}>Cancel</button>}
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="ok">{notice}</p>}
      </section>

      <section className="card">
        <h2>Readings on {date}</h2>
        {readings.length === 0 ? <p className="muted">No readings for this date yet 🌱</p> : (
          <table><thead><tr><th>Slot</th><th>Value (mg/dl)</th><th /></tr></thead>
            <tbody>{readings.map((r) => (
              <tr key={r.id}><td>{r.slotLabel}</td><td><strong>{r.value}</strong></td>
                <td className="actions">
                  <button className="link" onClick={() => { setEditing(r.id); setForm({ slot: r.slot, value: r.value }); }}>Edit</button>
                  <button className="link danger" onClick={() => remove(r.id)}>Delete</button>
                </td></tr>
            ))}</tbody></table>
        )}
      </section>

      {reports && (
        <div className="grid">
          <ReportCard title="Daily report" report={reports.daily} />
          <ReportCard title="Month-to-date report" report={reports.monthToDate} />
          <ReportCard title="Monthly report (previous month)" report={reports.monthly} />
        </div>
      )}

      {chartData.length > 1 && (
        <section className="card">
          <h2>Month-to-date trend</h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis domain={[40, 'auto']} /><Tooltip />
              <Line type="monotone" dataKey="value" stroke="#e0457b" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </section>
      )}
    </main>
  );
}
