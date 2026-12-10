import { Link, useNavigate } from 'react-router-dom'; import Logo from './Logo.jsx'; import { useAuth } from '../auth.jsx';
const HOME = { patient: ['/dashboard', 'My appointments'], clinic: ['/clinic', 'Clinic dashboard'], admin: ['/admin', 'Admin'] };
export default function Navbar() {
  const { user, logout } = useAuth(); const nav = useNavigate(); const home = user && HOME[user.role];
  return (<header className="sticky top-0 z-[1000] px-3 pt-3"><nav className="glass mx-auto flex max-w-6xl items-center justify-between rounded-full px-4 py-2.5 sm:px-5">
    <Link to="/" aria-label="FlowDesk home"><Logo compact /></Link>
    <div className="flex items-center gap-2">
      <Link to="/search" className="btn-ghost hidden md:inline-flex">Find doctors</Link>
      {user ? (<><Link to={home[0]} className="btn-ghost !px-3 text-sm sm:!px-5 sm:text-base">{home[1]}</Link><button className="btn-primary !px-3 text-sm sm:!px-5 sm:text-base" onClick={async () => { await logout(); nav('/'); }}>Log out</button></>)
        : (<><Link to="/login" className="btn-ghost !px-3 text-sm sm:!px-5 sm:text-base">Clinic login</Link><Link to="/register-clinic" className="btn-primary !px-3 text-sm sm:!px-5 sm:text-base">Register clinic</Link></>)}
    </div></nav></header>);
}
