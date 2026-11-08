import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import Icon from '../Icons';
import { navItems } from './Sidebar';

let dirCache = null;
const loadDirectory = async () => {
  if (dirCache) return dirCache;
  const [t, p] = await Promise.all([api.get('/teams'), api.get('/players')]);
  dirCache = { teams: t.data || [], players: p.data || [] };
  return dirCache;
};

function QuickSearch({ onClose }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [dir, setDir] = useState(dirCache);
  const [cursor, setCursor] = useState(0);
  const input = useRef(null);
  useEffect(() => {
    input.current?.focus();
    if (!dirCache) loadDirectory().then(setDir).catch(() => setDir({ teams: [], players: [] }));
  }, []);
  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    const pages = navItems.filter(x => !n || x.label.toLowerCase().includes(n)).slice(0, n ? 5 : 8).map(x => ({ key: x.path, kind: 'Səhifə', label: x.label, to: x.path }));
    if (n.length < 2 || !dir) return pages;
    const teams = dir.teams.filter(t => t.name.toLowerCase().includes(n)).slice(0, 4).map(t => ({ key: t.id, kind: 'Komanda', label: t.name, to: `/admin/teams?q=${encodeURIComponent(t.name)}` }));
    const players = dir.players.filter(p => String(p.full_name).toLowerCase().includes(n)).slice(0, 6).map(p => ({ key: p.id, kind: 'Oyunçu', label: `${p.full_name}${p.jersey_number != null ? ' · #' + p.jersey_number : ''}`, to: `/admin/players?q=${encodeURIComponent(p.full_name)}` }));
    return [...teams, ...players, ...pages];
  }, [q, dir]);
  const go = r => { if (r) { navigate(r.to); onClose(); } };
  const onKey = e => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setCursor(c => Math.min(results.length - 1, c + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor(c => Math.max(0, c - 1)); }
    else if (e.key === 'Enter') go(results[cursor]);
  };
  return (
    <div className="modal-backdrop qs-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card qs-card" role="dialog" aria-modal="true" aria-label="Sürətli axtarış">
        <div className="qs-input">
          <Icon name="search" size={18} />
          <input ref={input} value={q} onChange={e => { setQ(e.target.value); setCursor(0); }} onKeyDown={onKey} placeholder="Səhifə, komanda və ya oyunçu axtar…" aria-label="Sürətli axtarış" />
          <kbd>Esc</kbd>
        </div>
        <ul className="qs-list" role="listbox">
          {results.length ? results.map((r, i) => (
            <li key={r.kind + r.key} role="option" aria-selected={i === cursor}>
              <button type="button" className={i === cursor ? 'is-on' : ''} onMouseEnter={() => setCursor(i)} onClick={() => go(r)}><em>{r.kind}</em><span>{r.label}</span></button>
            </li>
          )) : <li className="qs-empty">Nəticə tapılmadı</li>}
        </ul>
      </div>
    </div>
  );
}

export function Header({ onMenu = () => {} }) {
  const { user } = useAuth();
  const location = useLocation();
  const [search, setSearch] = useState(false);
  const item = navItems.filter(x => location.pathname.startsWith(x.path)).sort((a, b) => b.path.length - a.path.length)[0];
  useEffect(() => {
    const h = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  return (
    <header className="header">
      <button type="button" className="admin-burger" onClick={onMenu} aria-label="Menyunu aç"><Icon name="menu" size={22} /></button>
      <div className="header-left"><span className="header-kicker">KHAZAR LEAGUE / 2026</span><h1 className="page-title">{item?.label || 'İdarəetmə'}</h1></div>
      <div className="header-right">
        <button type="button" className="qs-trigger" onClick={() => setSearch(true)} aria-label="Sürətli axtarış (Ctrl+K)"><Icon name="search" size={16} /><span>Axtar</span><kbd>Ctrl K</kbd></button>
        <div className="header-user"><span className="user-avatar-small">{user?.full_name?.slice(0, 1) || 'A'}</span><span className="user-name-small">{user?.full_name || 'Admin'}</span></div>
      </div>
      {search && <QuickSearch onClose={() => setSearch(false)} />}
    </header>
  );
}
