import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from './Icons';

/** Shared admin feedback: toasts and promise-based confirmation dialog. */
const Ctx = createContext(null);
export const useAdminUi = () => useContext(Ctx) || { success() {}, error() {}, info() {}, confirm: async () => window.confirm('Davam edilsin?') };

export function AdminUiProvider({ children }) {
  const [toasts, setToasts] = useState([]), [dialog, setDialog] = useState(null), seq = useRef(0);
  const push = useCallback((type, message) => {
    const id = ++seq.current; setToasts(t => [...t.slice(-3), { id, type, message }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), type === 'error' ? 8000 : 4500);
  }, []);
  const confirm = useCallback(opts => new Promise(resolve => setDialog({ ...opts, resolve })), []);
  const api = useMemo(() => ({ success: m => push('success', m), error: m => push('error', m), info: m => push('info', m), confirm }), [push, confirm]);
  const close = ok => { dialog?.resolve(ok); setDialog(null); };
  return <Ctx.Provider value={api}>
    {children}
    <div className="toast-stack" role="region" aria-label="Bildirişlər">{toasts.map(t => <div key={t.id} className={`toast toast-${t.type}`} role={t.type === 'error' ? 'alert' : 'status'}><span>{t.message}</span><button type="button" aria-label="Bağla" onClick={() => setToasts(x => x.filter(y => y.id !== t.id))}><Icon name="close" size={14} /></button></div>)}</div>
    {dialog && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(false); }}>
      <div className="modal-card confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="cfm-title">
        <div className="modal-head"><div><span className="eyebrow">TƏSDİQ</span><h2 id="cfm-title">{dialog.title}</h2></div></div>
        <p>{dialog.message}</p>
        <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => close(false)}>{dialog.cancelText || 'Ləğv et'}</button><button type="button" autoFocus className={'btn ' + (dialog.danger ? 'btn-danger' : 'btn-primary')} onClick={() => close(true)}>{dialog.confirmText || 'Təsdiqlə'}</button></div>
      </div></div>}
  </Ctx.Provider>;
}
