import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import Icon from '../../components/Icons';
import { useAdminUi } from '../../components/AdminUi';
import { VsPresentation } from '../../components/VsPresentation';

const fmt = v => (v ? new Date(v).toLocaleString('az-AZ', { dateStyle: 'short', timeStyle: 'short' }) : '—');

function Ready({ ok, pending }) {
  if (ok) return <span className="badge badge-ok">Təsdiqlənib</span>;
  if (pending) return <span className="badge badge-info">Təsdiq gözləyir</span>;
  return <span className="badge badge-warn">Heyət yoxdur</span>;
}

export function MatchVsAdminPage() {
  const ui = useAdminUi();
  const [params, setParams] = useSearchParams();
  const matchId = params.get('match') || '';
  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [status, setStatus] = useState({});
  const [payload, setPayload] = useState(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const teamName = id => teams.find(t => t.id === id)?.name || id;
  const match = matches.find(m => m.id === matchId);

  const loadStatus = useCallback(() => api.get('/admin/vs-overview').then(r => setStatus(Object.fromEntries((r.data || []).map(x => [x.match_id, x])))).catch(() => {}), []);
  useEffect(() => {
    Promise.all([api.get('/matches'), api.get('/teams')])
      .then(([m, t]) => { setMatches(m.data || []); setTeams(t.data || []); })
      .catch(e => ui.error(e.response?.data?.error || 'Matçlar yüklənmədi.'))
      .finally(() => setLoading(false));
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadStatus]);

  const loadPayload = useCallback(async id => {
    if (!id) { setPayload(null); return; }
    try { setPayload((await api.get(`/matches/${id}/vs`)).data); }
    catch (e) { setPayload(null); ui.error(e.response?.data?.error || 'VS məlumatı yüklənmədi.'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { setPreview(false); loadPayload(matchId); }, [matchId, loadPayload]);

  const sorted = useMemo(() => [...matches].sort((a, b) => String(a.match_date || '9999').localeCompare(String(b.match_date || '9999')) || (a.round_number || 0) - (b.round_number || 0)), [matches]);
  const open = id => setParams(id ? { match: id } : {});

  const setPublished = async published => {
    const ok = await ui.confirm(published
      ? { title: payload?.published ? 'Təqdimatı yenilə' : 'VS təqdimatını yayımla', message: 'Təqdimat ictimai saytda matç səhifəsində və ana səhifədə görünəcək. İctimai görünüş hazırkı təsdiqlənmiş matç heyətlərindən istifadə edir.', confirmText: payload?.published ? 'Yenilə' : 'Yayımla' }
      : { title: 'Yayımdan götür', message: 'VS təqdimatı ictimai saytdan gizlənəcək. Matç heyətləri və məlumatlar silinmir.', confirmText: 'Yayımdan götür', danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await api.put(`/matches/${matchId}/vs`, { published });
      setPayload(r.data); loadStatus();
      ui.success(published ? 'VS təqdimatı ictimai saytda yayımlandı.' : 'VS təqdimatı yayımdan götürüldü.');
    } catch (e) { ui.error(e.response?.data?.error || 'Əməliyyat alınmadı.'); }
    finally { setBusy(false); }
  };

  const team = (side, t) => {
    const id = t.id;
    return (
      <div className="panel vs-admin-team" key={side}>
        <div className="panel-heading"><div><span className="eyebrow">{side === 'home' ? 'EV SAHİBİ' : 'QONAQ'}</span><h2>{teamName(id)}</h2></div><Ready ok={t.ready} pending={t.has_pending} /></div>
        <p className="muted-note">{t.ready ? `${t.formation || '—'} · ${t.starters.length} əsas, ${t.bench.length} ehtiyat` : 'Bu matç üçün təsdiqlənmiş heyət yoxdur.'}</p>
        {t.ready && <ol className="vs-admin-list">{t.starters.map(p => <li key={p.id}><b>{p.number ?? '·'}</b>{p.name}<small>{p.position}</small></li>)}</ol>}
        {t.ready && !!t.bench.length && <p className="muted-note">Ehtiyat: {t.bench.map(p => `#${p.number ?? '·'} ${p.name}`).join(', ')}</p>}
        <Link className="btn btn-small" to={`/admin/lineups?match=${matchId}&team=${id}`}><Icon name="edit" size={14} /> Matç heyətini redaktə et</Link>
      </div>
    );
  };

  return (
    <section className="page-shell admin-workspace">
      <div className="page-heading"><div><span className="eyebrow">TURNİR / MATÇ TƏQDİMATI</span><h1>VS təqdimat</h1><p>Hər iki komandanın matç heyəti təsdiqləndikdən sonra təqdimatı önizləyin və ictimai saytda yayımlayın.</p></div></div>

      <div className="panel table-panel"><div className="table-responsive"><table className="data-table">
        <thead><tr><th>Matç</th><th>Tur</th><th>Tarix</th><th>Ev sahibi heyəti</th><th>Qonaq heyəti</th><th>VS</th><th></th></tr></thead>
        <tbody>{loading ? <tr><td colSpan="7">Yüklənir…</td></tr> : sorted.map(m => {
          const s = status[m.id] || {};
          return <tr key={m.id} className={m.id === matchId ? 'is-selected' : ''}>
            <td><b>{teamName(m.home_team_id)}</b> – <b>{teamName(m.away_team_id)}</b></td>
            <td>{m.group_name ? `${m.group_name} · ` : ''}{m.round_name || '—'}</td>
            <td>{m.match_date ? String(m.match_date).slice(0, 10) : '—'}</td>
            <td><Ready ok={s.home_ready} pending={s.home_pending} /></td>
            <td><Ready ok={s.away_ready} pending={s.away_pending} /></td>
            <td>{s.published ? <span className="badge badge-ok">Yayımdadır</span> : <span className="badge">Yayımlanmayıb</span>}</td>
            <td><button type="button" className="btn btn-small" onClick={() => open(m.id)}>{m.id === matchId ? 'Açıqdır' : 'Aç'}</button></td>
          </tr>;
        })}</tbody>
      </table></div></div>

      {!match ? <div className="empty-state"><h3>Matç seçin</h3><p>Cədvəldən matçı açın.</p></div> : !payload ? <div className="loading-panel">Yüklənir…</div> : <>
        <div className="panel">
          <div className="panel-heading"><div><span className="eyebrow">SEÇİLMİŞ MATÇ</span><h2>{teamName(match.home_team_id)} – {teamName(match.away_team_id)}</h2></div>
            {payload.published ? <span className="badge badge-ok">Yayımdadır · {fmt(payload.published_at)}</span> : <span className="badge">Yayımlanmayıb</span>}</div>
          {!payload.ready && <div className="notice"><span>Yayım üçün hər iki komandanın matç heyəti təsdiqlənməlidir. Heyəti “Matç heyətləri” səhifəsində göndərib təsdiqləyin.</span></div>}
          <div className="vs-admin-actions">
            <button type="button" className="btn btn-outline" disabled={!payload.ready} onClick={() => setPreview(v => !v)}><Icon name="search" size={16} /> {preview ? 'Önizləməni gizlət' : 'Önizlə'}</button>
            {!payload.published && <button type="button" className="btn btn-primary" disabled={busy || !payload.ready} onClick={() => setPublished(true)}>Yayımla</button>}
            {payload.published && <button type="button" className="btn btn-primary" disabled={busy || !payload.ready} onClick={() => setPublished(true)}>Təqdimatı yenilə</button>}
            {payload.published && <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setPublished(false)}>Yayımdan götür</button>}
            {payload.published && <Link className="btn btn-ghost" to={`/matches/${matchId}/vs`} target="_blank" rel="noopener noreferrer">İctimai səhifəni aç <Icon name="external" size={14} /></Link>}
          </div>
        </div>
        <div className="vs-admin-grid">{team('home', payload.teams.home)}{team('away', payload.teams.away)}</div>
        {preview && payload.ready && <VsPresentation data={payload} preview />}
      </>}
    </section>
  );
}
