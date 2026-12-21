// Acordos financeiros: isenção, valor especial, parcelamento de atrasados e adiamento.
// Quem é do financeiro cria; se não for Pai/Mãe de santo, fica aguardando a aprovação deles.
// O motivo só é devolvido pelo servidor para o Pai e a Mãe de santo.
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { err, money } from "../../lib/helpers.js";
import "./acordos.css";

export const TIPOS = {
  isencao: { nome: "Isenção", desc: "Não paga nos meses escolhidos", cls: "t-isencao" },
  valor: { nome: "Valor especial", desc: "Paga um valor menor por um tempo", cls: "t-valor" },
  parcelamento: { nome: "Parcelamento", desc: "Atrasados divididos em parcelas", cls: "t-parcel" },
  adiamento: { nome: "Adiamento", desc: "Os meses vencem mais tarde", cls: "t-adia" }
};
const ym = (d) => String(d || "").slice(0, 7);
export const mesCurto = (d) => { if (!d) return ""; const [y, m] = ym(d).split("-"); return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+m - 1] + "/" + y.slice(2); };
const dataBR = (d) => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const primeiro = (n) => String(n || "").trim().split(/\s+/)[0];
const mesesEntre = (de, ate) => { const out = []; if (!de || !ate) return out; let [y, m] = ym(de).split("-").map(Number); const [y2, m2] = ym(ate).split("-").map(Number); while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, "0")}-01`); m++; if (m > 12) { m = 1; y++; } } return out; };
const proximosMeses = (n = 12) => { const d = new Date(), out = []; for (let i = -2; i < n; i++) { const x = new Date(d.getFullYear(), d.getMonth() + i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-01`); } return out; };

export function resumoAcordo(a, mens) {
  if (a.tipo === "isencao") return <>Não paga de <b>{mesCurto(a.mes_de)}</b> a <b>{mesCurto(a.mes_ate)}</b></>;
  if (a.tipo === "valor") return <>Paga <b>{money(a.valor)}</b> em vez de {money(mens)}, de {mesCurto(a.mes_de)} a {mesCurto(a.mes_ate)}</>;
  if (a.tipo === "adiamento") return <>{mesCurto(a.mes_de)} a {mesCurto(a.mes_ate)} passam a vencer em <b>{dataBR(a.novo_vencimento)}</b></>;
  const n = (a.meses_atrasados || []).length;
  return <>{n} {n === 1 ? "mês atrasado" : "meses atrasados"} ({money(n * mens)}) em <b>{a.parcelas}× de {money(n * mens / (a.parcelas || 1))}</b>, a 1ª em {dataBR(a.primeira_parcela)}</>;
}

export function GestaoAcordos() {
  const [d, setD] = useState(null), [tab, setTab] = useState("ativos"), [edit, setEdit] = useState(null), [aviso, setAviso] = useState(""), [pessoas, setPessoas] = useState([]);
  const carregar = async () => {
    const [{ data, error }, { data: ps }] = await Promise.all([supabase.rpc("admin_acordos"), supabase.from("profiles").select("id,name,is_pai_de_santo").eq("is_active", true).order("name")]);
    if (error) { setAviso(err(error)); setD({ acordos: [], atrasados: {} }); return; }
    setD(data); setPessoas((ps || []).filter((x) => !x.is_pai_de_santo));
    if (data.sou_pai && data.acordos.some((a) => a.status === "pendente")) setTab((t) => t === "ativos" ? "pendentes" : t);
  };
  useEffect(() => { carregar(); }, []);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 3500); return () => clearTimeout(t); }, [aviso]);
  if (!d) return <div className="hm-skeleton" style={{ marginTop: 14 }} />;
  const mens = Number(d.mensalidade || 40), ac = d.acordos || [];
  const grupos = { ativos: ac.filter((a) => a.status === "ativo"), pendentes: ac.filter((a) => a.status === "pendente"), encerrados: ac.filter((a) => a.status === "encerrado" || a.status === "recusado") };
  const mesAtual = ym(new Date().toISOString());
  const abreMao = grupos.ativos.reduce((s, a) => { const dentro = a.mes_de && ym(a.mes_de) <= mesAtual && ym(a.mes_ate) >= mesAtual; return s + (dentro && a.tipo === "isencao" ? mens : dentro && a.tipo === "valor" ? Math.max(0, mens - Number(a.valor)) : 0); }, 0);
  const decidir = async (a, acao) => {
    let texto = null;
    if (acao === "ajuste") { texto = window.prompt("O que precisa ajustar? Quem registrou recebe essa mensagem."); if (texto === null) return; }
    if (acao === "recusar") { texto = window.prompt("Quer deixar um recado para quem registrou? (opcional)") ; if (texto === null) return; }
    if (acao === "encerrar" && !window.confirm(`Encerrar o acordo de ${primeiro(a.nome)}? A partir do próximo mês a mensalidade volta ao normal.`)) return;
    const { error } = await supabase.rpc("admin_acordo_decidir", { p_id: a.id, p_acao: acao, p_texto: texto });
    if (error) return setAviso(err(error));
    setAviso({ aprovar: "Acordo aprovado. " + primeiro(a.nome) + " recebeu um aviso.", ajuste: "Pedido de ajuste enviado.", recusar: "Acordo recusado.", encerrar: "Acordo encerrado." }[acao]);
    carregar();
  };
  if (edit) return <FormAcordo d={d} pessoas={pessoas} inicial={edit === "novo" ? null : edit} mens={mens} onClose={() => setEdit(null)} onSaved={(msg) => { setEdit(null); setAviso(msg); carregar(); }} />;
  const lista = grupos[tab];
  return <div className="ac-wrap">
    <div className="row between gira-admin-header">
      <div><span className="eyebrow">FINANCEIRO</span><h2>Acordos</h2><p className="muted">Isenções, valores especiais, parcelamentos e adiamentos combinados com a casa.</p></div>
      <button className="btn primary" onClick={() => setEdit("novo")}>+ Novo acordo</button>
    </div>
    {aviso && <div className="toast">{aviso}</div>}
    <div className="ac-stats"><div><b>{grupos.ativos.length}</b><span>ativos</span></div><div><b>{grupos.pendentes.length}</b><span>aguardando os Pais</span></div><div><b>{money(abreMao)}</b><span>a casa abre mão neste mês</span></div></div>
    {d.sou_pai && grupos.pendentes.length > 0 && <div className="ac-aviso">🔔 <b>{grupos.pendentes.length === 1 ? "1 acordo esperando" : grupos.pendentes.length + " acordos esperando"} a aprovação de vocês.</b> Ele só passa a valer depois que vocês aprovarem.</div>}
    <div className="ac-tabs" role="tablist">{[["ativos", "Ativos"], ["pendentes", "Aguardando aprovação"], ["encerrados", "Encerrados"]].map(([k, l]) => <button type="button" role="tab" key={k} aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === "pendentes" && grupos.pendentes.length > 0 && <i>{grupos.pendentes.length}</i>}</button>)}</div>
    {!lista.length && <p className="muted" style={{ textAlign: "center", padding: 20 }}>Nenhum acordo aqui.</p>}
    {lista.map((a) => <div key={a.id} className={"ac" + (a.status === "pendente" ? " pend" : "")}>
      <div className="ac-top"><div><span className={"ac-tag " + TIPOS[a.tipo].cls}>{TIPOS[a.tipo].nome}</span><h4>{a.nome}</h4></div>
        <span className={"ac-st" + (a.status === "pendente" ? " pend" : "")}>{a.status === "pendente" ? "⏳ aguardando os Pais" : a.status === "ativo" ? "● ativo" : a.status === "recusado" ? "recusado" : "encerrado"}</span></div>
      <p className="ac-l1">{resumoAcordo(a, mens)}</p>
      <div className="ac-meses">{(a.tipo === "parcelamento" ? (a.meses_atrasados || []) : mesesEntre(a.mes_de, a.mes_ate)).map((m) => <span key={m} className={"ac-mes " + TIPOS[a.tipo].cls}>{mesCurto(m)}</span>)}</div>
      {d.sou_pai ? <div className="ac-motivo open"><small>Motivo (só os Pais leem)</small>{a.motivo || "Sem motivo escrito."}</div> : <div className="ac-motivo lock">🔒 Motivo visível só para o Pai e a Mãe de santo</div>}
      {a.ajuste && <div className="ac-ajuste"><small>{a.status === "recusado" ? "Recado dos Pais" : "Ajuste pedido pelos Pais"}</small>{a.ajuste}</div>}
      <div className="ac-meta">Registrado por {a.criou || "—"}{a.aprovou ? " · aprovado por " + a.aprovou : ""}{a.rever_em ? " · rever em " + dataBR(a.rever_em) : ""}</div>
      <div className="row" style={{ marginTop: 10, flexWrap: "wrap", gap: 6 }}>
        {a.status === "pendente" && d.sou_pai && <><button className="btn sm primary" onClick={() => decidir(a, "aprovar")}>Aprovar</button><button className="btn sm" onClick={() => decidir(a, "ajuste")}>Pedir ajuste</button><button className="btn sm ghost-x" onClick={() => decidir(a, "recusar")}>Recusar</button></>}
        {a.status === "pendente" && !d.sou_pai && <><span className="muted small">Os Pais já foram avisados.</span><button className="btn sm" onClick={() => setEdit(a)}>Editar</button></>}
        {a.status === "ativo" && <><button className="btn sm" onClick={() => setEdit(a)}>Editar</button><button className="btn sm" onClick={() => decidir(a, "encerrar")}>Encerrar agora</button></>}
        {(a.status === "encerrado" || a.status === "recusado") && <button className="btn sm" onClick={() => setEdit({ ...a, id: null, renovar: true })}>{a.status === "recusado" ? "Refazer" : "Renovar"}</button>}
      </div>
    </div>)}
  </div>;
}

function FormAcordo({ d, pessoas, inicial, mens, onClose, onSaved }) {
  const meses = proximosMeses(14);
  const [f, setF] = useState(() => inicial ? {
    profile: inicial.profile_id, tipo: inicial.tipo, de: inicial.mes_de || meses[2], ate: inicial.mes_ate || meses[3], valor: inicial.valor ?? Math.round(mens / 2),
    atrasados: inicial.renovar ? [] : (inicial.meses_atrasados || []), parcelas: inicial.parcelas || 2, primeira: inicial.primeira_parcela || "", vencimento: inicial.novo_vencimento || "",
    rever: inicial.renovar ? "" : (inicial.rever_em || ""), motivo: inicial.motivo || ""
  } : { profile: "", tipo: "isencao", de: meses[2], ate: meses[3], valor: Math.round(mens / 2), atrasados: [], parcelas: 2, primeira: "", vencimento: "", rever: "", motivo: "" });
  const [busy, setBusy] = useState(false), [erro, setErro] = useState("");
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const editando = inicial?.id;
  const abertos = (d.atrasados || {})[f.profile] || [];
  const opcoesAtrasados = [...new Set([...abertos.map((x) => String(x).slice(0, 10)), ...(editando ? f.atrasados : [])])].sort();
  const total = f.atrasados.length * mens;
  const salvar = async () => {
    setBusy(true); setErro("");
    const t = f.tipo, periodo = t !== "parcelamento";
    const { error } = await supabase.rpc("admin_acordo_salvar", {
      p_id: editando || null, p_profile: f.profile, p_tipo: t, p_mes_de: periodo ? f.de : null, p_mes_ate: periodo ? f.ate : null,
      p_valor: t === "valor" ? Number(String(f.valor).replace(",", ".")) : null, p_meses: t === "parcelamento" ? f.atrasados : null,
      p_parcelas: t === "parcelamento" ? Number(f.parcelas) : null, p_primeira: t === "parcelamento" ? f.primeira || null : null,
      p_vencimento: t === "adiamento" ? f.vencimento || null : null, p_rever: f.rever || null, p_motivo: f.motivo
    });
    setBusy(false);
    if (error) return setErro(err(error));
    onSaved(d.sou_pai ? "Acordo salvo e já valendo." : "Enviado. O Pai e a Mãe de santo receberam uma notificação.");
  };
  const ok = f.profile && (f.tipo === "parcelamento" ? f.atrasados.length && f.primeira : f.de <= f.ate && (f.tipo !== "adiamento" || f.vencimento) && (f.tipo !== "valor" || String(f.valor).trim() !== ""));
  const sel = (k) => <select className="select" value={ym(f[k]) + "-01"} onChange={(e) => set({ [k]: e.target.value })}>{meses.map((m) => <option key={m} value={m}>{mesCurto(m)}</option>)}</select>;
  return <div className="ac-wrap ac-form">
    <button className="btn" onClick={onClose}>‹ Voltar aos acordos</button>
    <h2 style={{ margin: "12px 0 14px" }}>{editando ? "Editar acordo" : inicial?.renovar ? "Renovar acordo" : "Novo acordo"}</h2>
    {inicial?.ajuste && inicial.status === "pendente" && <div className="ac-ajuste"><small>Ajuste pedido pelos Pais</small>{inicial.ajuste}</div>}
    <div className="field"><label htmlFor="ac-p">Com quem é o acordo?</label>
      <select id="ac-p" className="select" value={f.profile} onChange={(e) => set({ profile: e.target.value, atrasados: [] })}><option value="">Escolha a pessoa</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
    <div className="field"><label>Tipo de acordo</label>
      <div className="ac-tipos">{Object.entries(TIPOS).map(([k, v]) => <button type="button" key={k} className="ac-tipo" aria-pressed={f.tipo === k} onClick={() => set({ tipo: k })}><b>{v.nome}</b><span>{v.desc}</span></button>)}</div></div>
    {f.tipo !== "parcelamento" && <div className="field"><label>{f.tipo === "adiamento" ? "Quais mensalidades ficam para depois" : "Período"}</label>
      <div className="ac-two"><div>{sel("de")}<span className="muted small">de</span></div><div>{sel("ate")}<span className="muted small">até</span></div></div></div>}
    {f.tipo === "valor" && <div className="field"><label htmlFor="ac-v">Valor combinado por mês (R$)</label><input id="ac-v" className="input" inputMode="decimal" value={f.valor} onChange={(e) => set({ valor: e.target.value })} /><span className="muted small">A mensalidade normal é {money(mens)}.</span></div>}
    {f.tipo === "adiamento" && <div className="field"><label htmlFor="ac-vc">Nova data de vencimento</label><input id="ac-vc" className="input" type="date" value={f.vencimento} onChange={(e) => set({ vencimento: e.target.value })} /></div>}
    {f.tipo === "parcelamento" && <>
      <div className="field"><label>Meses em aberto que entram no parcelamento</label>
        {!f.profile ? <p className="muted small">Escolha a pessoa para ver os meses em aberto.</p> : !opcoesAtrasados.length ? <p className="muted small">Essa pessoa não tem mensalidades em aberto.</p> :
          <div className="ac-chk">{opcoesAtrasados.map((m) => <label key={m}><input type="checkbox" checked={f.atrasados.includes(m)} onChange={(e) => set({ atrasados: e.target.checked ? [...f.atrasados, m].sort() : f.atrasados.filter((x) => x !== m) })} />{mesCurto(m)}</label>)}</div>}</div>
      <div className="ac-two field"><div><label className="lbl" htmlFor="ac-pa">Parcelas</label><select id="ac-pa" className="select" value={f.parcelas} onChange={(e) => set({ parcelas: +e.target.value })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></div>
        <div><label className="lbl" htmlFor="ac-pr">1ª parcela vence</label><input id="ac-pr" className="input" type="date" value={f.primeira} onChange={(e) => set({ primeira: e.target.value })} /></div></div>
      {f.atrasados.length > 0 && <div className="ac-prev">{f.atrasados.length} {f.atrasados.length === 1 ? "mês" : "meses"} = <b>{money(total)}</b> → <b>{f.parcelas}× de {money(total / f.parcelas)}</b>, uma por mês{f.primeira ? " a partir de " + dataBR(f.primeira) : ""}</div>}
    </>}
    <div className="field"><label htmlFor="ac-rv">Rever em <span className="muted">(opcional)</span></label><input id="ac-rv" className="input" type="date" value={f.rever} onChange={(e) => set({ rever: e.target.value })} /><span className="muted small">Nesse dia o financeiro e os Pais recebem um lembrete para conversar de novo.</span></div>
    <div className="field"><label htmlFor="ac-m">Motivo</label><textarea id="ac-m" className="textarea" value={f.motivo} onChange={(e) => set({ motivo: e.target.value })} placeholder={editando && !d.sou_pai ? "Deixe em branco para manter o motivo que já foi escrito" : "O que aconteceu e o que foi combinado"} />
      <div className="ac-lock">🔒 Depois de salvo, só o Pai e a Mãe de santo conseguem ler o motivo.</div></div>
    {!d.sou_pai && <div className="ac-aviso">Como você não é Pai nem Mãe de santo, o acordo vai para a <b>aprovação deles</b> e só passa a valer depois do ok.</div>}
    {erro && <div className="gw-warning">{erro}</div>}
    <button className="btn primary ac-salvar" disabled={!ok || busy} onClick={salvar}>{busy ? "Salvando…" : d.sou_pai ? "Salvar acordo" : "Enviar para aprovação dos Pais"}</button>
  </div>;
}

// card na tela "Minha mensalidade" do filho
export function MeuAcordo({ mens }) {
  const [lista, setLista] = useState([]);
  useEffect(() => { supabase.rpc("meus_acordos").then(({ data }) => setLista(data || [])); }, []);
  if (!lista.length) return null;
  return lista.map((a) => <div key={a.id} className="ac-filho">
    <span className="eyebrow">Acordo com a casa</span>
    <h3>{a.tipo === "isencao" ? <>Você está isento(a) de {mesCurto(a.mes_de)} a {mesCurto(a.mes_ate)} 🤍</> : a.tipo === "valor" ? <>Sua mensalidade é {money(a.valor)} de {mesCurto(a.mes_de)} a {mesCurto(a.mes_ate)} 🤍</>
      : a.tipo === "adiamento" ? <>Suas mensalidades de {mesCurto(a.mes_de)} a {mesCurto(a.mes_ate)} vencem em {dataBR(a.novo_vencimento)} 🤍</> : <>Seus atrasados foram parcelados em {a.parcelas}× 🤍</>}</h3>
    <p>Combinado com os Pais. {a.tipo === "parcelamento" ? "As parcelas aparecem em \"Outras cobranças\", cada uma com a sua data." : a.tipo === "adiamento" ? "Até essa data elas não aparecem como atrasadas." : <>Depois disso, a mensalidade volta ao valor normal ({money(mens)}).</>} Qualquer coisa, é só falar com eles.</p>
  </div>);
}
