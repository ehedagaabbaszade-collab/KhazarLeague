import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import Pitch3D from '../../components/Pitch3D';
import Icon from '../../components/Icons';
import { useAdminUi } from '../../components/AdminUi';

const FORMATIONS = ['1-2-2-1', '1-2-1-2', '1-3-1-1', '1-1-3-1'];
const START_POSITIONS = ['Qapıçı', 'Müdafiəçi', 'Müdafiəçi', 'Yarımmüdafiəçi', 'Hücumçu', 'Hücumçu'];
const POINTS = {
  '1-2-2-1': [[50, 88], [25, 67], [75, 67], [25, 38], [75, 38], [50, 15]],
  '1-2-1-2': [[50, 88], [25, 67], [75, 67], [50, 48], [25, 20], [75, 20]],
  '1-3-1-1': [[50, 88], [18, 64], [50, 64], [82, 64], [50, 38], [50, 15]],
  '1-1-3-1': [[50, 88], [50, 67], [18, 42], [50, 42], [82, 42], [50, 15]],
};
const STATUS = { approved: 'Təsdiqlənib', pending: 'Gözləyir', rejected: 'Ləğv edilib' };
const fmt = v => (v ? new Date(v).toLocaleString('az-AZ', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export function TeamLineupAdminPage() {
  const ui = useAdminUi();
  const [params, setParams] = useSearchParams();
  const teamId = params.get('team') || '';
  const [teams, setTeams] = useState([]), [players, setPlayers] = useState([]), [status, setStatus] = useState([]);
  const [history, setHistory] = useState([]), [formation, setFormation] = useState(FORMATIONS[0]);
  const [selected, setSelected] = useState(Array(8).fill('')), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const team = teams.find(t => t.id === teamId);
  const roster = useMemo(() => players.filter(p => p.team_id === teamId), [players, teamId]);
  const pending = useMemo(() => {
    const approved = history.filter(v => v.status === 'approved').sort((a, b) => b.version - a.version)[0];
    const p = history.filter(v => v.status === 'pending').sort((a, b) => b.version - a.version)[0];
    return p && (!approved || p.version > approved.version) ? p : null;
  }, [history]);
  const current = useMemo(() => history.filter(v => v.status === 'approved').sort((a, b) => b.version - a.version)[0] || null, [history]);

  const loadStatus = useCallback(() => api.get('/admin/attention').then(r => setStatus(r.data.lineup_status || [])).catch(() => {}), []);
  useEffect(() => {
    Promise.all([api.get('/teams'), api.get('/players')]).then(([t, p]) => { setTeams(t.data || []); setPlayers(p.data || []); })
      .catch(e => ui.error(e.response?.data?.error || 'Komandalar və oyunçular yüklənmədi.')).finally(() => setLoading(false));
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadStatus]);

  const fill = useCallback(version => {
    const next = Array(8).fill('');
    (version?.players || []).slice().sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)).forEach(p => {
      if (p.is_starter) { const i = next.slice(0, 6).findIndex(x => !x); if (i >= 0) next[i] = p.player_id; }
      else { const i = next.slice(6).findIndex(x => !x); if (i >= 0) next[6 + i] = p.player_id; }
    });
    setSelected(next); if (version?.formation && FORMATIONS.includes(version.formation)) setFormation(version.formation);
  }, []);

  const loadHistory = useCallback(async id => {
    if (!id) { setHistory([]); return; }
    try {
      const r = await api.get(`/teams/${id}/lineup/history`); const list = r.data || []; setHistory(list);
      const ap = list.filter(v => v.status === 'approved').sort((a, b) => b.version - a.version)[0]; fill(ap || null);
      if (!ap) setSelected(Array(8).fill(''));
    } catch (e) { ui.error(e.response?.data?.error || 'Heyət tarixçəsi yüklənmədi.'); }
  }, [fill, ui]);
  useEffect(() => { loadHistory(teamId); }, [teamId, loadHistory]);

  const used = selected.filter(Boolean);
  const duplicate = new Set(used).size !== used.length;
  const startersFilled = selected.slice(0, 6).every(Boolean);
  const update = (i, v) => setSelected(old => old.map((x, k) => (k === i ? v : x)));
  const openTeam = id => setParams(id ? { team: id } : {});

  const submit = async () => {
    if (!teamId) return ui.error('Əvvəlcə komanda seçin.');
    if (!startersFilled) return ui.error('6 əsas oyunçunun hamısını seçin.');
    if (duplicate) return ui.error('Eyni oyunçunu iki dəfə seçmək olmaz.');
    setBusy(true);
    try {
      const pts = POINTS[formation];
      const body = selected.map((id, i) => id ? ({ player_id: id, is_starter: i < 6, position: i < 6 ? START_POSITIONS[i] : `Ehtiyat ${i - 5}`, x: i < 6 ? pts[i][0] : null, y: i < 6 ? pts[i][1] : null, sort_order: i }) : null).filter(Boolean);
      const r = await api.put(`/teams/${teamId}/lineup`, { formation, players: body });
      ui.success(`Yeni heyət (v${r.data.lineup.version}) təsdiqə göndərildi. İctimai profildə hələ əvvəlki təsdiqlənmiş heyət görünür.`);
      await loadHistory(teamId); loadStatus();
    } catch (e) { ui.error(e.response?.data?.error || 'Heyət yadda saxlanmadı.'); } finally { setBusy(false); }
  };
  const approve = async version => {
    const ok = await ui.confirm({ title: `v${version.version} heyətini dərc et`, message: `${team?.name || 'Komanda'} üçün bu versiya ictimai profildə görünəcək və əvvəlki təsdiqlənmiş versiyanı əvəz edəcək.`, confirmText: 'Təsdiqlə və dərc et' });
    if (!ok) return;
    setBusy(true);
    try { await api.post(`/teams/${teamId}/lineup/${version.id}/approve`); ui.success('Heyət təsdiqləndi və ictimai profildə dərc edildi.'); await loadHistory(teamId); loadStatus(); }
    catch (e) { ui.error(e.response?.data?.error || 'Təsdiq mümkün olmadı.'); } finally { setBusy(false); }
  };

  const nameOf = id => players.find(p => p.id === id)?.full_name || id;
  const previewPlayers = selected.slice(0, 6).map((id, i) => ({ player: roster.find(p => p.id === id), point: POINTS[formation][i] })).filter(x => x.player);
  const bench = selected.slice(6).map(id => roster.find(p => p.id === id)).filter(Boolean);

  return <section className="page-shell admin-workspace team-lineup-admin">
    <div className="page-heading"><div><span className="eyebrow">KOMANDALAR / HEYƏTLƏR</span><h1>Komanda heyətləri</h1><p>6 əsas və 2 ehtiyat oyunçu seçin, təsdiqə göndərin və dərc edin. İctimai profildə yalnız təsdiqlənmiş versiya görünür.</p></div></div>

    <div className="panel table-panel"><div className="table-responsive"><table className="data-table">
      <thead><tr><th>Komanda</th><th>Dərc olunmuş</th><th>Formasiya</th><th>Gözləyən</th><th></th></tr></thead>
      <tbody>{status.map(s => <tr key={s.team_id} className={s.team_id === teamId ? 'is-selected' : ''}>
        <td><b>{s.team_name}</b></td>
        <td>{s.approved_version ? <span className="status-pill">v{s.approved_version} · {fmt(s.approved_at)}</span> : <span className="badge badge-warn">Heyət yoxdur</span>}</td>
        <td>{s.formation || '—'}</td>
        <td>{s.pending_version ? <span className="badge badge-info">v{s.pending_version} təsdiq gözləyir</span> : '—'}</td>
        <td><button type="button" className="btn btn-small" onClick={() => openTeam(s.team_id)}>{s.team_id === teamId ? 'Açıqdır' : 'Aç'}</button></td>
      </tr>)}</tbody>
    </table></div></div>

    {loading ? <div className="loading-panel">Yüklənir…</div> : !team ? <div className="empty-state"><h3>Komanda seçin</h3><p>Yuxarıdakı cədvəldən komandanı açın.</p></div> : <>
      <div className="panel team-lineup-panel">
        <div className="panel-heading"><div><span className="eyebrow">REDAKTƏ</span><h2>{team.name}</h2></div>
          <label className="field inline-field">Formasiya<select value={formation} onChange={e => setFormation(e.target.value)}>{FORMATIONS.map(x => <option key={x}>{x}</option>)}</select></label></div>
        {pending && <div className="notice"><span><b>v{pending.version}</b> təsdiq gözləyir ({fmt(pending.submitted_at)}).</span><button type="button" className="btn btn-small" disabled={busy} onClick={() => approve(pending)}>Təsdiqlə və dərc et</button></div>}
        <div className="team-lineup-roster">
          {Array.from({ length: 8 }, (_, i) => <label key={i} className="field">{i < 6 ? `${i + 1}. ${START_POSITIONS[i]}` : `Ehtiyat ${i - 5}`}
            <select value={selected[i]} onChange={e => update(i, e.target.value)}><option value="">{i < 6 ? 'Oyunçu seçin' : 'Seçilməyib'}</option>
              {roster.filter(p => !used.includes(p.id) || selected[i] === p.id).map(p => <option key={p.id} value={p.id}>#{p.jersey_number ?? '—'} · {p.full_name}</option>)}</select></label>)}
        </div>
        {roster.length < 6 && <p className="team-lineup-error">Bu komandada yalnız {roster.length} oyunçu var; heyət üçün ən azı 6 lazımdır.</p>}
        {duplicate && <p className="team-lineup-error">Eyni oyunçu bir neçə yerdə seçilib.</p>}
        <div className="team-lineup-actions">
          <button type="button" className="btn btn-primary" disabled={busy || !startersFilled || duplicate} onClick={submit}>{busy ? 'Gözləyin…' : 'Yeni versiya kimi təsdiqə göndər'}</button>
          {current && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => fill(current)}>Dərc olunmuş heyətə qaytar</button>}
        </div>
      </div>

      <Pitch3D team={team} title={`${team.name} · heyət önizləməsi`} formation={formation} playerLink={false}
        players={previewPlayers.map(({ player, point }, i) => ({ id: player.id, name: player.full_name, number: player.jersey_number ?? i + 1, position: START_POSITIONS[selected.indexOf(player.id)] || '', x: point[0], y: point[1] }))}
        bench={bench.map(p => ({ id: p.id, name: p.full_name, number: p.jersey_number, position: 'Ehtiyat' }))} emptyText="Önizləmə üçün start heyətindən oyunçu seçin." />

      <div className="panel"><div className="panel-heading"><div><span className="eyebrow">TARİXÇƏ</span><h2>Heyət versiyaları</h2></div></div>
        {!history.length ? <p className="muted-note">Bu komanda üçün hələ heç bir versiya yoxdur.</p> : <div className="table-responsive"><table className="data-table">
          <thead><tr><th>Versiya</th><th>Status</th><th>Formasiya</th><th>Əsas heyət</th><th>Göndərilib</th><th>Təsdiq</th><th></th></tr></thead>
          <tbody>{history.map(v => <tr key={v.id}>
            <td><b>v{v.version}</b></td><td><span className={'badge ' + (v.status === 'approved' ? 'badge-ok' : v.status === 'pending' ? 'badge-info' : '')}>{STATUS[v.status] || v.status}</span></td>
            <td>{v.formation}</td><td className="cell-wrap">{(v.players || []).filter(p => p.is_starter).map(p => nameOf(p.player_id)).join(', ')}</td>
            <td>{fmt(v.submitted_at)}</td><td>{fmt(v.approved_at)}</td>
            <td className="cell-actions"><button type="button" className="btn btn-small" onClick={() => { fill(v); window.scrollTo({ top: 0, behavior: 'smooth' }); ui.info(`v${v.version} redaktəyə yükləndi. Yeni versiya kimi göndərə bilərsiniz.`); }}><Icon name="edit" size={14} /> Redaktəyə yüklə</button></td>
          </tr>)}</tbody></table></div>}
      </div></>}
  </section>;
}
