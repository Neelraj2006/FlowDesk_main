import { Link } from 'react-router-dom'; import Logo from './Logo.jsx';
const L = [['About FlowDesk', '/info/about'], ['Contact', '/info/contact'], ['Patient support', '/info/support'], ['Clinic registration', '/register-clinic'], ['Privacy policy', '/info/privacy'], ['Terms and conditions', '/info/terms']];
export default function Footer() {
  return (<footer className="mt-20 bg-slate-50 py-10"><div className="mx-auto grid max-w-6xl gap-6 px-4 text-sm text-navy/70 md:grid-cols-2">
    <div><Logo /><p className="mt-2 max-w-sm">FlowDesk helps patients find and book doctors. All doctors and clinics shown are fictional demonstration data.</p></div>
    <nav aria-label="Footer" className="grid grid-cols-2 gap-2 sm:grid-cols-3">{L.map(([t, to]) => <Link key={to} to={to} className="hover:text-flow-blue">{t}</Link>)}</nav>
  </div></footer>);
}
