import { NavLink, useNavigate } from 'react-router-dom';
import Icon from '../Icons';
import { useAuth } from '../../context/AuthContext';

export const navItems = [
  {path:'/admin/audit-logs',label:'Audit jurnalı',icon:'audit',roles:['super_admin']},
  {path:'/admin/team-lineups',label:'Komanda heyətləri',icon:'lineup',roles:['super_admin']},
  {path:'/admin/match-vs',label:'VS təqdimat',icon:'ball',roles:['super_admin']},
  {path:'/admin/lineups',label:'Matç heyətləri',icon:'lineup',roles:['super_admin','tournament_admin','match_official']},
  {path:'/admin/dashboard',label:'İcmal',icon:'dashboard',roles:['super_admin','tournament_admin']},
  {path:'/admin/tournaments',label:'Turnir',icon:'trophy',roles:['super_admin','tournament_admin']},
  {path:'/admin/seasons',label:'Mövsümlər',icon:'calendar',roles:['super_admin','tournament_admin']},
  {path:'/admin/teams',label:'Komandalar',icon:'shield',roles:['super_admin','tournament_admin']},
  {path:'/admin/players',label:'Oyunçular',icon:'user',roles:['super_admin','tournament_admin']},
  {path:'/admin/player-positions',label:'Mövqe təsdiqi',icon:'check',roles:['super_admin']},
  {path:'/admin/matches',label:'Oyun təqvimi',icon:'ball',roles:['super_admin','tournament_admin','match_official']},
  {path:'/admin/standings',label:'Qrup cədvəlləri',icon:'table',roles:['super_admin','tournament_admin']},
  {path:'/admin/knockout',label:'Pley-off',icon:'bracket',roles:['super_admin','tournament_admin']},
  {path:'/admin/awards',label:'Mükafatlar',icon:'award',roles:['super_admin','tournament_admin']},
  {path:'/admin/announcements',label:'Xəbərlər və elanlar',icon:'news',roles:['super_admin','tournament_admin','media_manager']},
  {path:'/admin/documents',label:'Sənədlər',icon:'doc',roles:['super_admin','tournament_admin']},
  {path:'/admin/media',label:'Media Studio',icon:'media',roles:['super_admin','media_manager']},
  {path:'/admin/media-templates',label:'Media şablonları',icon:'doc',roles:['super_admin','media_manager']},
  {path:'/admin/sponsors',label:'Sponsorlar',icon:'sponsor',roles:['super_admin','tournament_admin']},
  {path:'/admin/settings',label:'Parametrlər',icon:'settings',roles:['super_admin']}
];
const GROUPS=[['Ümumi',['dashboard']],['Turnir',['tournaments','seasons','matches','standings','knockout','lineups','match-vs','team-lineups']],['Klublar',['teams','players','player-positions']],['Məzmun',['announcements','awards','documents','media','media-templates','sponsors']],['Sistem',['audit-logs','settings']]];
export function Sidebar({open=false,onClose=()=>{}}){
 const {user,logout}=useAuth(); const navigate=useNavigate();
 const items=navItems.filter(x=>x.roles.includes('super_admin') && user?.role==='super_admin');
 const sections=GROUPS.map(([label,keys])=>[label,keys.map(k=>items.find(x=>x.path==='/admin/'+k)).filter(Boolean)]).filter(([,list])=>list.length);
 return <><div className={'sidebar-scrim'+(open?' is-open':'')} onClick={onClose} aria-hidden="true"/><aside className={'sidebar'+(open?' is-open':'')} aria-label="Admin menyu">
 <div className="sidebar-header"><div className="brand"><span className="brand-mark">KL</span><span>KHAZAR <b>LEAGUE</b></span></div><small>İdarəetmə mərkəzi</small></div>
 <nav className="sidebar-nav" aria-label="İdarəetmə naviqasiyası">{sections.map(([label,list])=><div className="nav-group" key={label}><span className="nav-caption">{label}</span>{list.map(x=><NavLink key={x.path} to={x.path} onClick={onClose} title={x.label} className={({isActive})=>`nav-link ${isActive?'active':''}`}><span className="nav-icon"><Icon name={x.icon}/></span><span className="nav-label">{x.label}</span></NavLink>)}</div>)}</nav>
 <div className="sidebar-footer"><div className="user-info"><div className="user-avatar">{user?.full_name?.slice(0,1)||'A'}</div><div className="user-details"><span className="user-name">{user?.full_name||'Admin'}</span><span className="user-role">{user?.role==='super_admin'?'Super Admin':user?.role}</span></div></div><a className="public-link" href="/"><span>İctimai sayta keç</span> <Icon name="external" size={14}/></a><button className="logout-btn" onClick={()=>{logout();navigate('/login')}}><Icon name="logout" size={18}/> <span>Çıxış</span></button></div></aside></>
}
