import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icons';

export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api')).replace(/\/api\/?$/, '');
export const LOGO = '/khazar-league-logo.jpg';
export const isDone = m => ['completed', 'finished', 'played'].includes(String(m?.match_status || m?.status || '').toLowerCase());
export { fmtDate, fmtTime, fmtDateTime } from '../lib/dates';

export function TeamMark({ team, size = 40, className = '' }) {
  const style = { width: size, height: size };
  if (team?.logo_path) return <img className={`team-mark ${className}`} style={style} src={`${API_ORIGIN}${team.logo_path}`} alt="" loading="lazy" />;
  return <span className={`team-mark team-mark-fallback ${className}`} style={style} aria-hidden="true">{(team?.short_name || team?.name || 'KL').slice(0, 2).toUpperCase()}</span>;
}

const NAV = [['/matches', 'Matçlar'], ['/standings', 'Qruplar'], ['/teams', 'Komandalar'], ['/players', 'Oyunçular'], ['/statistics', 'Statistika']];

export function PublicShell({ children }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.style.colorScheme = 'dark'; }, []);
  return <div className="kl public">
    <a className="skip-link" href="#main">Əsas məzmuna keç</a>
    <header className="pv-header">
      <Link to="/" className="pv-brand" aria-label="Khazar League - ana səhifə"><img src={LOGO} alt="" /><span><b>KHAZAR</b><i>LEAGUE</i></span></Link>
      <nav id="pv-nav" className={'pv-nav' + (open ? ' is-open' : '')} aria-label="Əsas naviqasiya">
        {NAV.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'is-active' : ''}>{label}</NavLink>)}
        <Link className="pv-nav-admin" to="/login">İdarəetmə paneli</Link>
      </nav>
      <div className="pv-actions">
        <Link className="btn btn-lime pv-admin" to="/login"><Icon name="user" size={16} /><span>İdarəetmə</span></Link>
        <button type="button" className="pv-burger" aria-expanded={open} aria-controls="pv-nav" aria-label={open ? 'Menyunu bağla' : 'Menyunu aç'} onClick={() => setOpen(v => !v)}><Icon name={open ? 'close' : 'menu'} size={22} /></button>
      </div>
    </header>
    <main id="main" className="pv-main">{children}</main>
    <footer className="pv-footer">
      <div className="pv-footer-top">
        <div className="pv-footer-brand"><img src={LOGO} alt="" /><div><strong>Khazar League</strong><p>Xəzər Universiteti tələbə futbol liqası. Rəsmi nəticələr yalnız liqa rəhbərliyi tərəfindən təsdiqlənir.</p></div></div>
        <nav aria-label="Alt naviqasiya">{NAV.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}<Link to="/login">İdarəetmə paneli</Link></nav>
      </div>
      <div className="pv-footer-bottom"><span>© 2026 Khazar League</span><span>16 komanda · 4 qrup · 8 pley-off iştirakçısı</span></div>
    </footer>
  </div>;
}
