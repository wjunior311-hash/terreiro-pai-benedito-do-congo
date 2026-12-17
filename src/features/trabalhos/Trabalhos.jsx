// Trabalhos de fim de ano: área provisória. O filho escolhe um período (uma vaga por período)
// e conta o que precisa fazer; os Pais chamam no WhatsApp para combinar horário e detalhes.
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { err, whatsappLink } from "../../lib/helpers.js";
import { maskTel } from "../comunidade/Comunidade.jsx";
import "./trabalhos.css";

const PER = { manha: "Manhã", tarde: "Tarde", noite: "Noite" };
const TIPOS = ["Ebó", "Bori", "Oferenda", "Outro"];
const ORI = ["Búzios", "Entidade", "Por intuição", "Outro"];
const diaD = (d) => new Date(d + "T12:00:00");
const dm = (d) => diaD(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const sem = (d) => diaD(d).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
const quando = (d, p) => `${sem(d)}, ${dm(d)} · ${PER[p].toLowerCase()}`;
const primeiro = (n) => String(n || "").trim().split(/\s+/)[0];
const porDia = (lista) => { const m = new Map(); (lista || []).forEach((x) => { if (!m.has(x.dia)) m.set(x.dia, []); m.get(x.dia).push(x); }); return [...m]; };

export function TrabalhosTela({ go }) {
  const [e, setE] = useState(null), [sel, setSel] = useState(null), [aviso, setAviso] = useState(""), [busy, setBusy] = useState(false);
  const [f, setF] = useState({ tipos: [], ori: "", detalhe: "", tel: "" });
  const carregar = async () => {
    const { data, error } = await supabase.rpc("trabalhos_estado");
    if (error) { setAviso(err(error)); setE({ aberta: false }); return; }
    setE(data); setF((x) => x.tel ? x : { ...x, tel: maskTel(data?.telefone || "") });
  };
  useEffect(() => { carregar(); }, []);
  if (!e) return <div className="hm-skeleton" style={{ marginTop: 14 }} />;
  if (!e.aberta) return <div className="tb"><div className="card"><b>A área de trabalhos está fechada no momento.</b><p className="muted small">Quando os Pais abrirem novos períodos, ela aparece aqui de novo.</p><button className="btn" onClick={() => go("home")}>Voltar ao início</button></div></div>;
  const meu = e.meu, ok = f.tipos.length && f.ori && f.tel.replace(/\D/g, "").length >= 10;
  const enviar = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("trabalhos_pedir", { p_periodo: sel, p_tipos: f.tipos, p_orientacao: f.ori, p_detalhe: f.detalhe, p_whatsapp: f.tel });
    setBusy(false);
    if (error) { setAviso(err(error)); carregar(); return; }
    setSel(null); setAviso("Pedido enviado aos Pais."); carregar();
  };
  const cancelar = async () => {
    if (!window.confirm("Cancelar seu pedido? O período fica livre para outra pessoa.")) return;
    const { error } = await supabase.rpc("trabalhos_cancelar");
    if (error) return setAviso(err(error));
    setAviso("Pedido cancelado."); carregar();
  };
  const s = (e.periodos || []).find((x) => x.id === sel);
  return <div className="tb">
    <div className="tb-hero"><span className="eyebrow">Fim de ano</span><h2>Trabalhos com os Pais</h2>
      <p>Precisa fazer ebó, bori, oferenda ou outro trabalho? Escolha um dia e um período. Os Pais chamam você no WhatsApp para combinar o horário e os detalhes.</p></div>
    {aviso && <div className="toast">{aviso}</div>}
    {meu && <div className="tb-meu">
      <h3>{meu.status === "combinado" ? "Combinado com os Pais ✓" : "Pedido enviado ✓"}</h3>
      <p><b>{quando(meu.dia, meu.periodo)}</b> · {meu.tipos.join(", ")}</p>
      <p>{meu.status === "combinado" ? "Os Pais já combinaram com você. Para mudar alguma coisa, fale com eles pelo WhatsApp." : <>Agora é só aguardar: os Pais vão chamar você no WhatsApp <b>{maskTel(meu.whatsapp)}</b>.</>}</p>
      {meu.status === "novo" && <button className="btn" onClick={cancelar}>Cancelar pedido</button>}
    </div>}
    {porDia(e.periodos).map(([dia, ps]) => <div className="tb-dia" key={dia}>
      <h3>{dm(dia)} <small>· {sem(dia)}</small></h3>
      <div className="tb-slots">{["manha", "tarde", "noite"].map((k) => {
        const x = ps.find((y) => y.periodo === k);
        if (!x) return <span key={k} />;
        const mine = meu?.periodo_id === x.id;
        return <button type="button" key={k} className={"tb-slot" + (sel === x.id ? " sel" : "") + (mine ? " mine" : "") + (!x.ocupado && meu ? " wait" : "")}
          disabled={x.ocupado || !!meu} onClick={() => setSel(sel === x.id ? null : x.id)}>
          {PER[k]}<small>{mine ? "seu pedido" : x.ocupado ? "ocupado" : "livre"}</small></button>;
      })}</div>
    </div>)}
    {s && !meu && <div className="tb-form">
      <p className="tb-quando">{quando(s.dia, s.periodo)}</p>
      <div className="field"><label>O que você precisa fazer?</label>
        <div className="tb-chips">{TIPOS.map((t) => <button type="button" key={t} className="tb-chip" aria-pressed={f.tipos.includes(t)} onClick={() => setF({ ...f, tipos: f.tipos.includes(t) ? f.tipos.filter((y) => y !== t) : [...f.tipos, t] })}>{t}</button>)}</div></div>
      <div className="field"><label>Quem orientou?</label>
        <div className="tb-chips">{ORI.map((t) => <button type="button" key={t} className="tb-chip" aria-pressed={f.ori === t} onClick={() => setF({ ...f, ori: t })}>{t}</button>)}</div></div>
      <div className="field"><label htmlFor="tb-det">Conte um pouco mais <span className="muted">(opcional)</span></label>
        <textarea id="tb-det" className="textarea" value={f.detalhe} onChange={(x) => setF({ ...f, detalhe: x.target.value })} placeholder="O que saiu no jogo, o que a entidade pediu ou o que você está sentindo" /></div>
      <div className="field"><label htmlFor="tb-tel">Seu WhatsApp</label>
        <input id="tb-tel" className="input" inputMode="tel" value={f.tel} onChange={(x) => setF({ ...f, tel: maskTel(x.target.value) })} placeholder="(11) 90000-0000" /></div>
      <button className="btn primary tb-enviar" disabled={!ok || busy} onClick={enviar}>{busy ? "Enviando…" : "Enviar pedido aos Pais"}</button>
    </div>}
  </div>;
}

export function GestaoTrabalhos() {
  const [d, setD] = useState(null), [filtro, setFiltro] = useState("todos"), [aviso, setAviso] = useState(""), [edit, setEdit] = useState(null);
  const carregar = async () => { const { data, error } = await supabase.rpc("admin_trabalhos"); if (error) { setAviso(err(error)); setD({ periodos: [] }); } else setD(data); };
  useEffect(() => { carregar(); }, []);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 3000); return () => clearTimeout(t); }, [aviso]);
  if (!d) return <div className="hm-skeleton" style={{ marginTop: 14 }} />;
  const ps = d.periodos || [], ped = ps.filter((x) => x.pedido), novos = ped.filter((x) => x.pedido.status === "novo").length;
  const abrir = async (on) => { const { error } = await supabase.rpc("admin_trabalhos_abrir", { p_on: on }); if (error) return setAviso(err(error)); setAviso(on ? "Área aberta para os filhos." : "Área fechada. Os pedidos ficam guardados."); carregar(); };
  const status = async (x, st, txt) => {
    if (st === "cancelado" && !window.confirm(`Liberar o período de ${primeiro(x.pedido.nome)}? O pedido é cancelado e a vaga fica livre.`)) return;
    const { error } = await supabase.rpc("admin_trabalhos_status", { p_id: x.pedido.id, p_status: st }); if (error) return setAviso(err(error)); setAviso(txt); carregar();
  };
  const ST = { novo: ["A chamar", "novo"], combinado: ["Combinado", "ok"], feito: ["Feito", "ok"] };
  return <div className="tb tb-adm">
    <div className="row between gira-admin-header">
      <div><span className="eyebrow">FIM DE ANO</span><h2>Trabalhos com os Pais</h2><p className="muted">Pedidos de ebó, bori, oferenda e outros trabalhos. Uma vaga por período.</p></div>
      <label className="tb-toggle"><input type="checkbox" checked={!!d.aberta} onChange={(x) => abrir(x.target.checked)} /> Área aberta</label>
    </div>
    {aviso && <div className="toast">{aviso}</div>}
    <div className="gc-stats"><div><b>{novos}</b><span>a chamar</span></div><div><b>{ped.length}<small>/{ps.length}</small></b><span>vagas ocupadas</span></div><div><b>{ps.length - ped.length}</b><span>livres</span></div></div>
    <div className="gc-filtros">{[["todos", "Todos os períodos"], ["pedidos", "Só pedidos"], ["novo", "A chamar"]].map(([k, l]) => <button type="button" key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l}</button>)}</div>
    <div className="tb-lista">{ps.map((x) => {
      const p = x.pedido;
      if (!p) return filtro === "todos" ? <div className="tb-livre" key={x.id}><span><b>{quando(x.dia, x.periodo)}</b> · livre</span><button className="btn sm" onClick={() => setEdit({ periodo: x.id })}>+ Marcar ocupado</button></div> : null;
      if (filtro === "novo" && p.status !== "novo") return null;
      const msg = `Axé, ${primeiro(p.nome)}! 🙏🏾\nRecebemos seu pedido${p.tipos?.length ? " de " + p.tipos.join(", ").toLowerCase() : ""} para ${quando(x.dia, x.periodo)}. Vamos combinar o horário e o que você precisa trazer?\nTerreiro Pai Benedito do Congo`;
      return <div className="tb-req" key={x.id}>
        <span className="tb-when">{quando(x.dia, x.periodo)}</span>
        <h4>{p.nome}</h4>
        <div className="tb-tags">{p.fora && <span className="tb-tag">Fora do app</span>}{(p.tipos || []).map((t) => <span className="tb-tag" key={t}>{t}</span>)}
          {p.orientacao && <span className="tb-tag o">{p.orientacao === "Por intuição" ? "Por intuição" : "Orientado: " + p.orientacao}</span>}
          <span className={"tb-tag " + ST[p.status][1]}>{ST[p.status][0]}</span></div>
        {p.detalhe && <p>“{p.detalhe}”</p>}
        {p.whatsapp && <p className="muted small">WhatsApp {maskTel(p.whatsapp)}</p>}
        <div className="row">
          {p.whatsapp && <a className="btn sm gc-wa" href={whatsappLink(p.whatsapp, msg)} target="_blank" rel="noopener">Chamar no WhatsApp</a>}
          {p.status === "novo" && <button className="btn sm" onClick={() => status(x, "combinado", "Marcado como combinado.")}>Marcar combinado</button>}
          {p.status === "combinado" && <button className="btn sm" onClick={() => status(x, "feito", "Marcado como feito.")}>Marcar feito</button>}
          {p.status === "feito" && <button className="btn sm" onClick={() => status(x, "combinado", "Voltou para combinado.")}>Desfazer feito</button>}
          <button className="btn sm" onClick={() => setEdit({ periodo: x.id, pedido: p })}>Editar</button>
          <button className="btn sm ghost-x" onClick={() => status(x, "cancelado", "Vaga liberada.")}>Liberar vaga</button>
        </div>
      </div>;
    })}</div>
    {edit && <EditarPedido d={d} edit={edit} onClose={() => setEdit(null)} onSaved={(t) => { setEdit(null); setAviso(t); carregar(); }} />}
    <p className="muted small" style={{ marginTop: 10 }}>Com a área fechada, ela some do app dos filhos e os pedidos ficam guardados. Os filhos que já pediram veem a situação do pedido mudar quando vocês marcam "combinado".</p>
  </div>;
}

// Os Pais editam tudo do pedido (ou incluem um pedido para alguém num período livre)
function EditarPedido({ d, edit, onClose, onSaved }) {
  const p = edit.pedido, pessoas = d.pessoas || [];
  const [f, setF] = useState({ pessoa: p ? (p.fora ? "fora" : p.profile_id) : "", nome: p?.fora ? p.nome : "", periodo: edit.periodo, tipos: p?.tipos || [], ori: p?.orientacao || "", detalhe: p?.detalhe || "", tel: maskTel(p?.whatsapp || ""), status: p?.status || "novo" });
  const [e, setE] = useState(""), [busy, setBusy] = useState(false);
  const livres = (d.periodos || []).filter((x) => !x.pedido || x.id === edit.periodo);
  const oris = ORI.includes(f.ori) || !f.ori ? ORI : [...ORI, f.ori];
  const escolherPessoa = (id) => { if (id === "fora") return setF({ ...f, pessoa: id }); const x = pessoas.find((y) => y.id === id); setF({ ...f, pessoa: id, tel: !f.tel && x?.tel ? maskTel(x.tel) : f.tel }); };
  const salvar = async () => {
    setBusy(true); setE("");
    const { error } = await supabase.rpc("admin_trabalhos_salvar", { p_id: p?.id || null, p_periodo: f.periodo, p_profile: f.pessoa === "fora" ? null : f.pessoa, p_nome: f.pessoa === "fora" ? f.nome : null, p_tipos: f.tipos, p_orientacao: f.ori, p_detalhe: f.detalhe, p_whatsapp: f.tel, p_status: f.status });
    setBusy(false);
    if (error) return setE(err(error));
    onSaved(p ? "Pedido atualizado." : "Pedido incluído.");
  };
  return <div className="modal-back" onClick={onClose}><div className="modal tb-edit" onClick={(x) => x.stopPropagation()}>
    <div className="row between"><h3 style={{ margin: 0 }}>{p ? "Editar pedido" : "Incluir pedido"}</h3><button className="btn" onClick={onClose}>Fechar</button></div>
    <div className="field"><label htmlFor="tbe-p">Quem pediu</label>
      <select id="tbe-p" className="select" value={f.pessoa} onChange={(x) => escolherPessoa(x.target.value)}><option value="">Escolha a pessoa</option><option value="fora">✍️ Alguém que pediu por fora do app</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
    {f.pessoa === "fora" && <div className="field"><label htmlFor="tbe-n">Nome</label><input id="tbe-n" className="input" value={f.nome} onChange={(x) => setF({ ...f, nome: x.target.value })} placeholder="Quem combinou com vocês" /></div>}
    <div className="field"><label htmlFor="tbe-per">Dia e período</label>
      <select id="tbe-per" className="select" value={f.periodo} onChange={(x) => setF({ ...f, periodo: x.target.value })}>{livres.map((x) => <option key={x.id} value={x.id}>{quando(x.dia, x.periodo)}</option>)}</select></div>
    <div className="field"><label>O que precisa fazer <span className="muted">(opcional)</span></label>
      <div className="tb-chips">{TIPOS.map((t) => <button type="button" key={t} className="tb-chip" aria-pressed={f.tipos.includes(t)} onClick={() => setF({ ...f, tipos: f.tipos.includes(t) ? f.tipos.filter((y) => y !== t) : [...f.tipos, t] })}>{t}</button>)}</div></div>
    <div className="field"><label>Quem orientou <span className="muted">(opcional)</span></label>
      <div className="tb-chips">{oris.map((t) => <button type="button" key={t} className="tb-chip" aria-pressed={f.ori === t} onClick={() => setF({ ...f, ori: f.ori === t ? "" : t })}>{t}</button>)}</div></div>
    <div className="field"><label htmlFor="tbe-d">Detalhes</label><textarea id="tbe-d" className="textarea" value={f.detalhe} onChange={(x) => setF({ ...f, detalhe: x.target.value })} /></div>
    <div className="field"><label htmlFor="tbe-t">WhatsApp <span className="muted">(opcional)</span></label><input id="tbe-t" className="input" inputMode="tel" value={f.tel} onChange={(x) => setF({ ...f, tel: maskTel(x.target.value) })} /></div>
    <div className="field"><label>Situação</label>
      <div className="tb-chips">{[["novo", "A chamar"], ["combinado", "Combinado"], ["feito", "Feito"]].map(([k, l]) => <button type="button" key={k} className="tb-chip" aria-pressed={f.status === k} onClick={() => setF({ ...f, status: k })}>{l}</button>)}</div></div>
    {e && <div className="gw-warning">{e}</div>}
    <button className="btn primary tb-enviar" disabled={busy || !f.pessoa || (f.pessoa === "fora" && !f.nome.trim()) || (f.tel.replace(/\D/g, "").length > 0 && f.tel.replace(/\D/g, "").length < 10)} onClick={salvar}>{busy ? "Salvando…" : "Salvar"}</button>
  </div></div>;
}
