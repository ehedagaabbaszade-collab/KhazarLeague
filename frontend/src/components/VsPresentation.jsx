import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicApi } from '../services/api';
import Pitch3D, { loadKit } from './Pitch3D';
import { API_ORIGIN, TeamMark, fmtDate, fmtTime } from './PublicShell';

const STATUS = { scheduled: 'Planlaşdırılıb', completed: 'Başa çatıb', postponed: 'Təxirə salınıb', live: 'Planlaşdırılıb' };

/** Team colours derived from the real logo (same generator the 3D board uses). */
function useTeamColors(team) {
  const [c, setC] = useState({ a: '#35B8F5', b: '#55C8F5' });
  useEffect(() => {
    let live = true;
    loadKit(team, API_ORIGIN).then(kit => { if (live) setC({ a: kit.field.body, b: kit.field.sleeve }); }).catch(() => {});
    return () => { live = false; };
  }, [team?.id, team?.logo_path, team?.name]);
  return c;
}

function PlayerRow({ p, index }) {
  const initials = String(p.name || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('');
  return (
    <li className="vs-player" style={{ '--i': index }}>
      <b className="vs-num">{p.number ?? '·'}</b>
      {p.photo_path ? <img className="vs-photo" src={`${API_ORIGIN}${p.photo_path}`} alt="" loading="lazy" /> : <span className="vs-photo vs-photo-fallback" aria-hidden="true">{initials}</span>}
      <span className="vs-pname"><strong>{p.name || 'Oyunçu'}</strong><small>{p.position || 'Mövqe təsdiqlənməyib'}</small></span>
    </li>
  );
}

function TeamPanel({ side, team, colors, view }) {
  const [benchOpen, setBenchOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 900);
  return (
    <article className={`vs-team vs-${side}`} style={{ '--ta': colors.a, '--tb': colors.b }} aria-label={team.name}>
      <header className="vs-team-head">
        <TeamMark team={team} size={96} className="vs-crest" />
        <div><h2>{team.name}</h2>
          <div className="vs-meta"><span className="vs-swatch" style={{ background: colors.a }} /><span className="vs-swatch" style={{ background: colors.b }} />{team.formation && <em>{team.formation}</em>}<em>{side === 'home' ? 'Ev sahibi' : 'Qonaq'}</em></div></div>
      </header>
      {view === 'list' ? <>
        <h3 className="vs-sub">Start heyəti <small>{team.starters.length}</small></h3>
        <ol className="vs-players">{team.starters.map((p, i) => <PlayerRow key={p.id} p={p} index={i} />)}</ol>
        {!!team.bench.length && <section className="vs-bench">
          <button type="button" className="vs-bench-toggle" aria-expanded={benchOpen} onClick={() => setBenchOpen(v => !v)}>Ehtiyat oyunçular <small>{team.bench.length}</small><span>{benchOpen ? 'Gizlət' : 'Göstər'}</span></button>
          {benchOpen && <ol className="vs-players is-bench">{team.bench.map((p, i) => <PlayerRow key={p.id} p={p} index={i} />)}</ol>}
        </section>}
      </> : <Pitch3D team={team} title={team.name} formation={team.formation || ''}
        players={team.starters.map(p => ({ id: p.id, name: p.name, number: p.number, position: p.position, position_code: p.position_code, x: p.x, y: p.y }))}
        bench={team.bench.map(p => ({ id: p.id, name: p.name, number: p.number, position: p.position }))} />}
    </article>
  );
}

/** Full VS presentation. `data` comes from the VS payload (public or admin preview). */
export function VsPresentation({ data, preview = false }) {
  const [view, setView] = useState('list');
  const { match, teams } = data;
  const home = useTeamColors(teams.home), away = useTeamColors(teams.away);
  const when = [fmtDate(match.match_date), fmtTime(match.kickoff_time)].filter(Boolean).join(' · ');
  const done = match.match_status === 'completed' && match.home_score != null;
  const info = useMemo(() => [match.tournament_name, match.group_name ? `${match.group_name} qrupu` : null, match.round_name].filter(Boolean).join(' · '), [match]);
  return (
    <section className="vs vs-full" style={{ '--ha': home.a, '--hb': home.b, '--aa': away.a, '--ab': away.b }}>
      <div className="vs-bg" aria-hidden="true"><i /><i /><i /></div>
      <header className="vs-info">
        <span className="eyebrow">{info || 'Matç təqdimatı'}</span>
        <ul>
          <li><small>Tarix</small><b>{fmtDate(match.match_date) || 'Elan edilməyib'}</b></li>
          <li><small>Saat</small><b>{fmtTime(match.kickoff_time) || '—'}</b></li>
          <li><small>Stadion</small><b>{match.venue || 'Elan edilməyib'}</b></li>
          <li><small>Status</small><b className={done ? 'is-done' : ''}>{STATUS[match.match_status] || match.match_status}</b></li>
        </ul>
        {preview && <span className="badge badge-warn">Önizləmə{data.published ? ' · yayımdadır' : ' · yayımlanmayıb'}</span>}
      </header>
      <div className="vs-hero">
        <div className="vs-hero-side vs-hero-home"><TeamMark team={teams.home} size={132} className="vs-crest vs-crest-lg" /><b>{teams.home.name}</b></div>
        <div className="vs-center" aria-label={`${teams.home.name} qarşı ${teams.away.name}`}>
          <span className="vs-mark">VS</span>
          {done ? <strong className="vs-score">{match.home_score} : {match.away_score}</strong> : <span className="vs-when">{when || 'Tarix elan edilməyib'}</span>}
        </div>
        <div className="vs-hero-side vs-hero-away"><TeamMark team={teams.away} size={132} className="vs-crest vs-crest-lg" /><b>{teams.away.name}</b></div>
      </div>
      <div className="vs-tabs" role="tablist" aria-label="Heyət görünüşü">
        <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')}>Heyət siyahısı</button>
        <button role="tab" aria-selected={view === 'pitch'} className={view === 'pitch' ? 'is-on' : ''} onClick={() => setView('pitch')}>Taktiki meydança</button>
      </div>
      <div className="vs-columns">
        <TeamPanel side="home" team={teams.home} colors={home} view={view} />
        <TeamPanel side="away" team={teams.away} colors={away} view={view} />
      </div>
    </section>
  );
}

/** Compact VS card (home page and lists). Works from overview data only. */
export function VsCompact({ match, home, away }) {
  const hc = useTeamColors(home), ac = useTeamColors(away);
  const when = [fmtDate(match.match_date), fmtTime(match.kickoff_time)].filter(Boolean).join(' · ');
  return (
    <Link to={`/matches/${match.id}/vs`} className="vs-compact" style={{ '--ha': hc.a, '--aa': ac.a }}>
      <span className="vs-compact-top"><b>{match.group_name ? `${match.group_name} qrupu` : match.round_name || 'Matç'}</b><i>{when || 'Tarix elan edilməyib'}</i></span>
      <span className="vs-compact-row">
        <span className="vs-compact-team"><TeamMark team={home} size={56} /><em>{home?.name}</em></span>
        <span className="vs-compact-vs">VS</span>
        <span className="vs-compact-team"><TeamMark team={away} size={56} /><em>{away?.name}</em></span>
      </span>
      <span className="vs-compact-cta">Heyətlərə bax</span>
    </Link>
  );
}

/** Loads the published VS presentation for a match; renders nothing (or a hint) when it is not published. */
export function MatchVsSection({ matchId, standalone = false }) {
  const [state, setState] = useState({ loading: true, data: null });
  useEffect(() => {
    let live = true;
    setState({ loading: true, data: null });
    publicApi.getMatchVs(matchId).then(r => live && setState({ loading: false, data: r.data })).catch(() => live && setState({ loading: false, data: null }));
    return () => { live = false; };
  }, [matchId]);
  if (state.loading) return standalone ? <div className="pv-state" role="status"><i className="p3d-spinner" />VS təqdimatı yüklənir…</div> : null;
  if (!state.data) return standalone ? <div className="pv-empty"><b>VS təqdimatı hələ yayımlanmayıb</b><p>Heyətlər təsdiqləndikdən və təqdimat yayımlandıqdan sonra burada görünəcək.</p><Link className="btn btn-ghost" to={`/matches/${matchId}`}>Matç səhifəsinə qayıt</Link></div> : null;
  return <VsPresentation data={state.data} />;
}
