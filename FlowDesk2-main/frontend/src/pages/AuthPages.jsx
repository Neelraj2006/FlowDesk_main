import { useState } from 'react'; import { useNavigate, Link } from 'react-router-dom'; import { useAuth } from '../auth.jsx';
function Shell({ title, children, foot }) { return <div className="mx-auto max-w-md px-4 py-14"><h1 className="text-3xl font-extrabold">{title}</h1><div className="mt-6 space-y-4">{children}</div><p className="mt-6 text-sm text-navy/70">{foot}</p></div>; }
export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { const u = await login(f.email, f.password); nav({ patient: '/dashboard', clinic: '/clinic', admin: '/admin' }[u.role] || '/'); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return (<Shell title="Log in" foot={<>New patient? <Link className="font-semibold text-flow-blue" to="/register">Create an account</Link> · Clinic? <Link className="font-semibold text-flow-blue" to="/register-clinic">Register your clinic</Link></>}><form onSubmit={submit} className="space-y-4">
    <input required type="email" className="input" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
    <input required type="password" className="input" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button></form></Shell>);
}
export function Register() {
  const { register } = useAuth(); const nav = useNavigate(); const [f, setF] = useState({ fullName: '', email: '', password: '' }); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); setErr(''); try { await register(f); nav('/dashboard'); } catch (x) { setErr(x.message); } };
  return (<Shell title="Create your account" foot={<>Already registered? <Link className="font-semibold text-flow-blue" to="/login">Log in</Link></>}><form onSubmit={submit} className="space-y-4">
    <input required className="input" placeholder="Full name" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
    <input required type="email" className="input" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
    <input required minLength={8} type="password" className="input" placeholder="Password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}<button className="btn-primary w-full">Create account</button></form></Shell>);
}
