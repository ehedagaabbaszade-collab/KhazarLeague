import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicApi } from '../services/api';
import AnimatedCount from '../components/AnimatedCount';
import Icon from '../components/Icons';
import { PublicShell, TeamMark, isDone, fmtDate, fmtTime } from '../components/PublicShell';
import { useParams } from 'react-router-dom';
import { MatchVsSection, VsCompact } from '../components/VsPresentation';

function useLeague() {
  const [s, setS] = useState({ loading: true, error: '', data: null, tables: [], scorers: [] });
  useEffect(() => {
    let live = true;
    publicApi.getOverview().then(async r => {
      const data = { teams: [], groups: [], matches: [], players: [], announcements: [], sponsors: [], ...r.data };
      let tables = [], scorers = [];
      try { if (data.tournament?.id) tables = (await publicApi.getTournament(data.tournament.id)).data.groups || []; } catch { /* standings are optional */ }
      try { scorers = ((await publicApi.getStatistics()).data?.players?.top_scorers || []).filter(x => Number(x.goals) > 0); } catch { /* optional */ }
      if (live) setS({ loading: false, error: '', data, tables, scorers });
    }).catch(e => live && setS({ loading: false, error: e.response?.data?.error || 'Məlumat yüklənmədi. Server əlçatan deyil.', data: null, tables: [], scorers: [] }));
    return () => { live = false; };
  }, []);
  const teamMap = useMemo(() => Object.fromEntries((s.data?.teams || []).map(t => [t.id, t])), [s.data]);
  return { ...s, teamMap };
}

const Loading = ({ text = 'Yüklənir…' }) => <div className="pv-state" role="status"><i className="p3d-spinner" />{text}</div>;
const ErrorBox = ({ text }) => <div className="pv-state is-error" role="alert"><Icon name="close" size={18} />{text}</div>;
const Empty = ({ title, text }) => <div className="pv-empty"><Icon name="ball" size={28} /><b>{title}</b><p>{text}</p></div>;
const Head = ({ eyebrow, title, lead, children }) => <header className="pv-pagehead"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{lead && <p>{lead}</p>}</div>{children}</header>;

function Fixture({ m, teamMap, dense }) {
  const h = teamMap[m.home_team_id], a = teamMap[m.away_team_id], done = isDone(m);
  const when = [fmtDate(m.match_date), fmtTime(m.kickoff_time)].filter(Boolean).join(' · ');
  return <Link to={`/matches/${m.id}`} className={'fixture' + (done ? ' is-done' : '') + (dense ? ' is-dense' : '')}>
    <span className="fixture-meta"><b>{m.group_name ? `${m.group_name} qrupu` : m.round_name || 'Matç'}</b><i>{when || m.round_name || 'Tarix elan edilməyib'}</i></span>
    <span className="fixture-team"><TeamMark team={h} size={34} /><em>{h?.name || 'Ev sahibi'}</em></span>
    <span className="fixture-score">{done ? <><b>{m.home_score ?? '-'}</b><i>:</i><b>{m.away_score ?? '-'}</b></> : <small>VS</small>}</span>
    <span className="fixture-team is-away"><em>{a?.name || 'Qonaq'}</em><TeamMark team={a} size={34} /></span>
    <span className={'fixture-status ' + (done ? 'ok' : '')}>{m.vs_published ? <b className="vs-tag">VS</b> : null}{done ? 'Bitib' : 'Gözlənilir'}</span>
  </Link>;
}

function GroupTable({ g, compact }) {
  const rows = [...(g.teams || [])].sort((a, b) => (a.position || 99) - (b.position || 99));
  return <article className="gtable">
    <header><span>Qrup</span><strong>{g.group_name}</strong><small>{rows.length} komanda</small></header>
    <table><thead><tr><th>#</th><th>Komanda</th><th title="Oyun">O</th><th title="Qələbə">Q</th>{!compact && <><th title="Heç-heçə">H</th><th title="Məğlubiyyət">M</th><th title="Top fərqi">TF</th></>}<th title="Xal">Xal</th></tr></thead>
      <tbody>{rows.map((t, i) => <tr key={t.id} className={t.qualified ? 'is-qualified' : ''}>
        <td><span className="pos">{t.position || i + 1}</span></td>
        <td><Link to={`/teams/${t.id}`} className="gt-team"><TeamMark team={t} size={26} /><span>{t.short_name || t.name}</span></Link></td>
        <td>{t.played ?? 0}</td><td>{t.won ?? 0}</td>{!compact && <><td>{t.drawn ?? 0}</td><td>{t.lost ?? 0}</td><td>{(t.goal_difference ?? 0) > 0 ? '+' : ''}{t.goal_difference ?? 0}</td></>}
        <td><b>{t.points ?? 0}</b></td></tr>)}</tbody></table>
    <footer><i /> İlk 2 komanda pley-offa vəsiqə qazanır</footer>
  </article>;
}

function tablesOrFallback(tables, data) {
  if (tables.length) return tables;
  return (data?.groups || []).map(g => ({ group_name: g.name, teams: (data.teams || []).filter(t => t.group_id === g.id).map(t => ({ ...t, played: 0, won: 0, drawn: 0, lost: 0, points: 0, goal_difference: 0 })) }));
}

export function PublicHome() {
  const { loading, error, data, tables, scorers, teamMap } = useLeague();
  const matches = data?.matches || [], teams = data?.teams || [], players = data?.players || [];
  const sorted = useMemo(() => [...matches].sort((a, b) => String(a.match_date || '9999').localeCompare(String(b.match_date || '9999')) || (a.round_number || 0) - (b.round_number || 0)), [matches]);
  const upcoming = sorted.filter(m => !isDone(m)), finished = sorted.filter(isDone).reverse();
  const next = upcoming.find(m => m.match_date) || upcoming[0] || null;
  const vsUpcoming = upcoming.filter(m => m.vs_published && teamMap[m.home_team_id] && teamMap[m.away_team_id]).slice(0, 2);
  const news = (data?.announcements || []).filter(a => a.is_published !== 0 && a.status !== 'draft').slice(0, 3);
  const tbl = tablesOrFallback(tables, data);
  const home = next && teamMap[next.home_team_id], away = next && teamMap[next.away_team_id];
  return <PublicShell>
    <section className="hero">
      <div className="hero-pitch" aria-hidden="true"><svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" strokeWidth="2"><rect x="30" y="30" width="340" height="540" /><path d="M30 300h340" /><circle cx="200" cy="300" r="62" /><rect x="110" y="30" width="180" height="90" /><rect x="110" y="480" width="180" height="90" /><rect x="155" y="30" width="90" height="36" /><rect x="155" y="534" width="90" height="36" /></g></svg></div>
      <div className="hero-copy">
        <span className="eyebrow">Xəzər Universiteti · 2026 mövsümü</span>
        <h1><span>Khazar</span><span className="outline">League</span></h1>
        <p>16 komanda, 4 qrup və bir kubok. Rəsmi təqvim, qrup cədvəlləri, heyətlər və statistika — liqanın bütün məlumatı bir yerdə.</p>
        <div className="hero-cta"><Link className="btn btn-lime btn-lg" to="/matches">Matç mərkəzi <Icon name="arrow" size={18} /></Link><Link className="btn btn-ghost btn-lg" to="/standings">Qrup cədvəlləri</Link></div>
      </div>
      <aside className="hero-slab" aria-label="Növbəti matç">
        <span className="slab-tag">{next ? (next.match_date ? 'Növbəti matç' : 'Təqvim gözlənilir') : 'Matç yoxdur'}</span>
        {next ? <>
          <div className="slab-teams"><div><TeamMark team={home} size={72} /><b>{home?.name || 'Ev sahibi'}</b></div><span>VS</span><div><TeamMark team={away} size={72} /><b>{away?.name || 'Qonaq'}</b></div></div>
          <dl><div><dt>Tarix</dt><dd>{fmtDate(next.match_date) || 'Elan edilməyib'}</dd></div><div><dt>Saat</dt><dd>{fmtTime(next.kickoff_time) || '—'}</dd></div><div><dt>Mərhələ</dt><dd>{next.group_name ? `${next.group_name} qrupu` : next.round_name || '—'}</dd></div></dl>
          <Link to={`/matches/${next.id}`} className="slab-link">Matç detalları <Icon name="arrow" size={16} /></Link>
        </> : <p className="slab-empty">{loading ? 'Yüklənir…' : 'Rəsmi matç hələ təyin edilməyib.'}</p>}
      </aside>
    </section>

    <section className="numbers" aria-label="Liqa rəqəmləri">
      {[['Komanda', teams.length], ['Oyunçu', players.length], ['Qrup', data?.groups?.length ?? 0], ['Matç', matches.length], ['Bitmiş', finished.length]].map(([l, v]) => <div key={l}><b><AnimatedCount value={v} /></b><span>{l}</span></div>)}
    </section>

    {error && <ErrorBox text={error} />}

    <section className="band band-light" id="qruplar">
      <div className="wrap">
        <div className="band-head"><div><span className="eyebrow">Qrup mərhələsi</span><h2>4 qrup. 16 komanda.</h2></div><Link className="link-arrow" to="/standings">Bütün cədvəllər <Icon name="arrow" size={16} /></Link></div>
        {loading ? <Loading /> : tbl.length ? <div className="gtable-grid">{tbl.map(g => <GroupTable key={g.group_name} g={g} compact />)}</div> : <Empty title="Qrup cədvəli yoxdur" text="Turnir qrupları yaradıldıqdan sonra burada görünəcək." />}
        <ol className="path" aria-label="Turnir yolu"><li><b>16</b><span>komanda</span></li><li><b>4</b><span>qrup</span></li><li><b>2</b><span>hər qrupdan irəliləyir</span></li><li><b>8</b><span>pley-off iştirakçısı</span></li></ol>
      </div>
    </section>

    <section className="band" id="matclar">
      <div className="wrap">
        <div className="band-head"><div><span className="eyebrow">Matç mərkəzi</span><h2>Təqvim və nəticələr</h2></div><Link className="link-arrow" to="/matches">Bütün matçlar <Icon name="arrow" size={16} /></Link></div>
        {vsUpcoming.length > 0 && <div className="vs-compact-grid" aria-label="VS təqdimatları">{vsUpcoming.map(m => <VsCompact key={m.id} match={m} home={teamMap[m.home_team_id]} away={teamMap[m.away_team_id]} />)}</div>}
        {loading ? <Loading /> : <div className="split">
          <div><h3 className="mini-title">Gələcək matçlar</h3>{upcoming.length ? <div className="fixture-list">{upcoming.slice(0, 5).map(m => <Fixture key={m.id} m={m} teamMap={teamMap} dense />)}</div> : <Empty title="Matç yoxdur" text="Planlaşdırılmış matç tapılmadı." />}</div>
          <div><h3 className="mini-title">Son nəticələr</h3>{finished.length ? <div className="fixture-list">{finished.slice(0, 5).map(m => <Fixture key={m.id} m={m} teamMap={teamMap} dense />)}</div> : <Empty title="Nəticə hələ yoxdur" text="Nəticələr oyun bitdikdən sonra Super Admin tərəfindən təsdiqlənir." />}</div>
        </div>}
        <aside className="sofa-cta" aria-label="Rəsmi SofaScore turnir səhifəsi">
          <div className="sofa-cta-text"><b>Rəsmi turnir SofaScore-da</b><span>Canlı hesablar, cədvəllər və statistika üçün rəsmi turnir səhifəsinə keç.</span></div>
          <a className="sofa-cta-btn" href="https://www.sofascore.com/minifootball/tournament/azerbaijan/khazar-league-2026/39843#id:108039" target="_blank" rel="noopener noreferrer">
            <span className="sofa-logo"><img src="/sofascore-logo.png" alt="Sofascore" width="120" height="18" loading="lazy" /></span>
            <span className="sofa-label">SofaScore-da turniri izlə</span>
            <Icon name="external" size={16} />
          </a>
        </aside>
      </div>
    </section>

    <section className="band band-ink" id="liderler">
      <div className="wrap">
        <div className="band-head"><div><span className="eyebrow">Statistika</span><h2>Qol kralları</h2></div><Link className="link-arrow" to="/statistics">Tam statistika <Icon name="arrow" size={16} /></Link></div>
        {scorers.length ? <ol className="leaders">{scorers.slice(0, 5).map((r, i) => <li key={r.player.id}><span className="rank">{i + 1}</span><Link to={`/players/${r.player.id}`}><b>{r.player.full_name}</b><small>{r.player.team_name}</small></Link><strong>{r.goals}</strong></li>)}</ol> : <Empty title="Qol statistikası hələ yoxdur" text="İlk təsdiqlənmiş nəticədən sonra qol kralları burada görünəcək." />}
      </div>
    </section>

    <section className="band" id="komandalar">
      <div className="wrap">
        <div className="band-head"><div><span className="eyebrow">İştirakçılar</span><h2>16 klub</h2></div><Link className="link-arrow" to="/teams">Komandalar <Icon name="arrow" size={16} /></Link></div>
        {loading ? <Loading /> : <div className="crest-wall">{teams.map(t => <Link key={t.id} to={`/teams/${t.id}`} className="crest"><TeamMark team={t} size={84} /><b>{t.short_name || t.name}</b></Link>)}</div>}
      </div>
    </section>

    {!!news.length && <section className="band band-light" id="xeberler"><div className="wrap">
      <div className="band-head"><div><span className="eyebrow">Xəbərlər</span><h2>Liqadan elanlar</h2></div></div>
      <div className="news-row">{news.map(a => <Link key={a.id} to={`/news/${a.id}`} className="news-item"><span>{a.type || 'Elan'}</span><h3>{a.title}</h3><p>{a.summary || String(a.content || '').slice(0, 140)}</p></Link>)}</div>
    </div></section>}
  </PublicShell>;
}

export function MatchVsPage() {
  const { matchId } = useParams();
  return <PublicShell><div className="wrap page vs-page"><MatchVsSection matchId={matchId} standalone /></div></PublicShell>;
}

export function TeamsDirectory() {
  const { loading, error, data, tables } = useLeague();
  const groups = useMemo(() => {
    const tb = tablesOrFallback(tables, data); const byId = Object.fromEntries((data?.teams || []).map(t => [t.id, t]));
    return tb.map(g => ({ name: g.group_name, teams: (g.teams || []).map(t => ({ ...byId[t.id], ...t })) }));
  }, [tables, data]);
  return <PublicShell><div className="wrap page">
    <Head eyebrow="Klublar" title="Komandalar" lead="Liqanın 16 klubu qruplar üzrə. Profilə keçmək üçün komandanı seçin." />
    {loading ? <Loading /> : error ? <ErrorBox text={error} /> : !groups.length ? <Empty title="Komanda yoxdur" text="Komandalar əlavə edildikdən sonra burada görünəcək." /> :
      groups.map(g => <section key={g.name} className="dir-group"><h2><span>{g.name}</span> qrupu</h2><div className="team-tiles">{g.teams.map(t => <Link key={t.id} to={`/teams/${t.id}`} className="team-tile"><TeamMark team={t} size={64} /><div><b>{t.name}</b><small>{t.played ?? 0} oyun · {t.points ?? 0} xal</small></div><Icon name="arrow" size={18} /></Link>)}</div></section>)}
  </div></PublicShell>;
}

export function PlayersDirectory() {
  const { loading, error, data, teamMap } = useLeague();
  const [q, setQ] = useState(''), [team, setTeam] = useState('');
  const list = useMemo(() => (data?.players || []).filter(p => (!team || p.team_id === team) && (!q || `${p.full_name} ${p.position || ''}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'az')), [data, q, team]);
  return <PublicShell><div className="wrap page">
    <Head eyebrow="Heyətlər" title="Oyunçular" lead={`${data?.players?.length ?? 0} qeydiyyatdan keçmiş oyunçu`} />
    <div className="filters"><label className="search"><Icon name="search" size={18} /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Ad və ya mövqe üzrə axtar" aria-label="Oyunçu axtar" /></label>
      <select value={team} onChange={e => setTeam(e.target.value)} aria-label="Komanda filtri"><option value="">Bütün komandalar</option>{(data?.teams || []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
    {loading ? <Loading /> : error ? <ErrorBox text={error} /> : !list.length ? <Empty title="Oyunçu tapılmadı" text="Axtarış və ya filtri dəyişin." /> :
      <div className="player-rows">{list.map(p => <Link key={p.id} to={`/players/${p.id}`} className="player-row"><b className="jersey">{p.jersey_number ?? '—'}</b><span className="pr-name"><strong>{p.full_name}</strong><small>{p.position || 'Mövqe təsdiqlənməyib'}</small></span><span className="pr-team"><TeamMark team={teamMap[p.team_id]} size={24} />{teamMap[p.team_id]?.name || ''}</span><Icon name="arrow" size={16} /></Link>)}</div>}
  </div></PublicShell>;
}

export function MatchCenter() {
  const { loading, error, data, teamMap } = useLeague();
  const [tab, setTab] = useState('all');
  const rounds = useMemo(() => {
    const ms = (data?.matches || []).filter(m => tab === 'all' || (tab === 'done' ? isDone(m) : !isDone(m)));
    const map = new Map(); ms.forEach(m => { const k = m.round_name || 'Matçlar'; if (!map.has(k)) map.set(k, { n: m.round_number || 99, items: [] }); map.get(k).items.push(m); });
    return [...map.entries()].sort((a, b) => a[1].n - b[1].n);
  }, [data, tab]);
  return <PublicShell><div className="wrap page">
    <Head eyebrow="Rəsmi təqvim" title="Matç mərkəzi" lead="Nəticələr oyun bitdikdən sonra Super Admin tərəfindən təsdiqlənir." />
    <div className="tabs" role="tablist">{[['all', 'Hamısı'], ['upcoming', 'Gələcək'], ['done', 'Bitmiş']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {loading ? <Loading /> : error ? <ErrorBox text={error} /> : !rounds.length ? <Empty title="Matç tapılmadı" text="Bu bölmədə göstəriləcək matç yoxdur." /> :
      rounds.map(([name, r]) => <section key={name} className="dir-group"><h2>{name}</h2><div className="fixture-list">{r.items.map(m => <Fixture key={m.id} m={m} teamMap={teamMap} />)}</div></section>)}
  </div></PublicShell>;
}

export function PublicStandingsPage() {
  const { loading, error, data, tables } = useLeague();
  const tbl = tablesOrFallback(tables, data);
  const played = tbl.some(g => (g.teams || []).some(t => t.played > 0));
  const slot = (gName, pos) => { const g = tbl.find(x => x.group_name === gName); const t = g?.teams?.find(x => x.position === pos); return { label: `${gName}${pos}`, team: played ? t : null }; };
  const ties = [[slot('A', 1), slot('B', 2)], [slot('B', 1), slot('A', 2)], [slot('C', 1), slot('D', 2)], [slot('D', 1), slot('C', 2)]];
  return <PublicShell><div className="wrap page">
    <Head eyebrow="Turnir cədvəli" title="Qruplar və pley-off" lead="Cədvəllər təsdiqlənmiş nəticələrdən hesablanır. Hər qrupdan ilk 2 komanda pley-offa çıxır." />
    {loading ? <Loading /> : error ? <ErrorBox text={error} /> : !tbl.length ? <Empty title="Qrup cədvəli yoxdur" text="Turnir qrupları yaradıldıqdan sonra burada görünəcək." /> : <div className="gtable-grid is-wide">{tbl.map(g => <GroupTable key={g.group_name} g={g} />)}</div>}
    <section className="dir-group"><h2>Pley-off yolu</h2>
      <div className="bracket" aria-label="Pley-off cütləşmələri"><div className="bracket-col"><h3>Dörddəbir final</h3>{ties.map((t, i) => <div className="tie" key={i}>{t.map(s => <div key={s.label} className={'slot' + (s.team ? ' has-team' : '')}><b>{s.label}</b><span>{s.team ? s.team.name : 'Qrup mərhələsindən sonra'}</span></div>)}</div>)}</div>
        <div className="bracket-col"><h3>Yarımfinal</h3>{[0, 1].map(i => <div className="tie" key={i}><div className="slot"><b>QF{i * 2 + 1}</b><span>Qalib</span></div><div className="slot"><b>QF{i * 2 + 2}</b><span>Qalib</span></div></div>)}</div>
        <div className="bracket-col"><h3>Final</h3><div className="tie is-final"><div className="slot"><b>SF1</b><span>Qalib</span></div><div className="slot"><b>SF2</b><span>Qalib</span></div></div></div></div>
      {!played && <p className="muted-note">Cütləşmə yerləri qrup nəticələri təsdiqləndikdən sonra komanda adları ilə doldurulur.</p>}
    </section>
  </div></PublicShell>;
}
