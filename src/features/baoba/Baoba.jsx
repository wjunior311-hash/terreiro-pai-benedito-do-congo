// Debaixo do Baobá (fim de ano 2026): cada filho pendura uma trouxinha (cartinha) e amarra
// uma fita de desejo para 2027. Um presente por pessoa, com nome e assinatura feita com o dedo.
import { useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { err } from "../../lib/helpers.js";
import { DEFS, SELO, PANOS, FITA_COR, cena, trouxaSvg, doDa, primeiro } from "./arte.js";
import "./baoba.css";

const TIPOS = ["Reflexão", "Mensagem", "Aprendizado"];
const PERG = {
  "Reflexão": ["O que 2026 mudou em você?", "Que momento numa gira você guarda no coração?", "O que você leva da casa para a sua vida?"],
  "Mensagem": ["Quem da casa você quer agradecer, e por quê?", "O que você diria para quem chegou este ano?", "Que recado você deixa para os Pais?"],
  "Aprendizado": ["O que os guias te ensinaram este ano?", "Qual foi a maior lição de uma tarefa da casa?", "O que você aprendeu errando?"]
};
const TIT = [["Sua cartinha", "Uma reflexão, uma mensagem ou um aprendizado do ano para deixar na casa."], ["Sua fita de desejo", "Ela fica amarrada num galho do Baobá, junto com o seu presente."], ["Embrulho e assinatura", "Escolha o pano da trouxinha e assine. Depois é só pendurar."]];

export function useBaoba() {
  const [e, setE] = useState(null);
  const load = async () => { const { data, error } = await supabase.rpc("baoba_estado"); setE(error ? { erro: err(error), presentes: [] } : data); };
  useEffect(() => { load(); }, []);
  return [e, load];
}

export const Defs = () => <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: DEFS }} />;

export function BaobaTela() {
  const [e, load] = useBaoba();
  const [modo, setModo] = useState("arvore"), [novoId, setNovoId] = useState(null), [aberto, setAberto] = useState(null), [selo, setSelo] = useState(false), [aviso, setAviso] = useState("");
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 3200); return () => clearTimeout(t); }, [aviso]);
  if (!e) return <div className="hm-skeleton" style={{ marginTop: 14 }} />;
  const ps = e.presentes || [], meu = ps.find((p) => p.meu);
  const ord = meu ? [meu, ...ps.filter((p) => p !== meu)] : ps;
  const clicarCena = (ev) => {
    const b = ev.target.closest("[data-b]"), f = ev.target.closest("[data-f]");
    if (b) setAberto(ps[+b.dataset.b]);
    else if (f) { const p = ps[+f.dataset.f]; setAviso(`Fita ${doDa(p.nome)} ${primeiro(p.nome)}: “${p.desejo}”`); }
  };
  if (modo === "escrever") return <><Defs /><Escrever meu={meu} onCancel={() => setModo("arvore")} onSaved={async (id, primeiraVez) => { await load(); setNovoId(id); setModo("arvore"); window.scrollTo({ top: 0 }); if (primeiraVez) setTimeout(() => setSelo(true), 1100); else setAviso("Seu presente foi atualizado."); }} /></>;
  return <div className="bb">
    <Defs />
    <div className="bb-scene">
      <div className="bb-head">
        <div><span className="bb-eb">Fim de ano na casa · {e.aberto ? "até 06/01" : "encerrado"}</span><h1>Debaixo <em>do Baobá</em></h1></div>
        <div className="bb-count"><b>{ps.length}</b><span>{ps.length === 1 ? "presente" : "presentes"}</span></div>
      </div>
      <svg viewBox="0 30 400 530" role="img" aria-label="Baobá com as trouxinhas e as fitas de desejo da casa" onClick={clicarCena} dangerouslySetInnerHTML={{ __html: cena(ps, novoId) }} />
      {ps.length > 0 && <div className="bb-hint"><span>Toque numa trouxinha para abrir</span></div>}
    </div>
    {aviso && <div className="toast">{aviso}</div>}
    <div className="bb-below">
      <div className="bb-intro">
        <p>Em muitas regiões da África, é debaixo do baobá que a comunidade se reúne: ali se conversa, se decide e os mais velhos contam as histórias que não podem se perder. O baobá é a árvore da memória, que atravessa as secas e guarda a palavra de quem veio antes.</p>
        <p>Neste fim de ano, a casa se reúne debaixo do nosso Baobá. Deixe aqui o que 2026 te ensinou, pendure sua trouxinha e amarre sua fita de desejo para 2027. {e.aberto ? <>Fica aberto até <b>6 de janeiro</b>.</> : <>Os presentes foram recebidos até <b>6 de janeiro</b>.</>}</p>
        <div className="bb-ganhe"><span dangerouslySetInnerHTML={{ __html: SELO }} /><span><b>Semente para 2027</b>{e.aberto ? "Quem deixar seu presente ganha esta insígnia, que só existe agora." : "A insígnia de quem deixou seu presente no Baobá."}</span></div>
      </div>
      {e.aberto && <div className="bb-cta">
        {meu ? <><button className="bb-btn" onClick={() => setAberto(meu)}>Ver o meu presente</button><button className="bb-btn line" onClick={() => setModo("escrever")}>Editar</button></>
          : <button className="bb-btn" onClick={() => setModo("escrever")}>Deixar meu presente no Baobá</button>}
      </div>}
      <h2>Presentes <small>{ps.length} de {e.filhos} filhos</small></h2>
      {ps.length ? <div className="bb-grid">{ord.map((p) => <button key={p.id} className={"bb-pres" + (p.meu ? " mine" : "")} onClick={() => setAberto(p)}>
        <span dangerouslySetInnerHTML={{ __html: trouxaSvg(p.pano) }} /><span>{p.meu ? "Seu presente" : <>Presente {doDa(p.nome)}<br />{primeiro(p.nome)}</>}</span></button>)}</div>
        : <p className="muted">Ninguém pendurou ainda. Que tal ser o primeiro presente da casa?</p>}
      {ps.length > 0 && <><h2>Fitas de desejo para 2027</h2>
        <div className="bb-fitas">{ord.map((p) => <div key={p.id}><i style={{ background: FITA_COR[p.fita] }} /><span><p>“{p.desejo}”</p><small>fita {doDa(p.nome)} {p.nome}</small></span></div>)}</div></>}
    </div>
    {aberto && <Abrir resumo={aberto} onClose={() => setAberto(null)} />}
    {selo && <div className="bb-modal" onClick={() => setSelo(false)}><div className="bb-selo" onClick={(x) => x.stopPropagation()}>
      <div className="bb-selo-ic" dangerouslySetInnerHTML={{ __html: SELO }} />
      <span className="bb-eb">Nova insígnia</span><h3>Semente para 2027</h3>
      <p>Seu presente e sua fita de desejo estão debaixo do Baobá. Que o que você plantou floresça em 2027. Axé!</p>
      <button className="bb-btn" onClick={() => { setSelo(false); setAberto(meu); }}>Ver meu presente</button>
    </div></div>}
  </div>;
}

function Abrir({ resumo, onClose }) {
  const [p, setP] = useState(null), [solto, setSolto] = useState(0);
  useEffect(() => { supabase.rpc("baoba_presente", { p_id: resumo.id }).then(({ data }) => setP(data)); }, [resumo.id]);
  const desamarrar = () => { if (solto) return; setSolto(1); setTimeout(() => setSolto(2), 450); setTimeout(() => setSolto(3), 950); };
  return <div className="bb-modal" onClick={(x) => { if (x.target === x.currentTarget) onClose(); }}>
    <div className="bb-open">
      {solto < 3 && <><button type="button" className={"bb-big" + (solto >= 1 ? " solto" : "") + (solto >= 2 ? " sai" : "")} onClick={desamarrar} aria-label={"Desamarrar o presente " + doDa(resumo.nome) + " " + primeiro(resumo.nome)} dangerouslySetInnerHTML={{ __html: trouxaSvg(resumo.pano) }} />
        {!solto && <div className="bb-toque">Toque para desamarrar</div>}</>}
      {solto >= 3 && (p ? <div className="bb-carta">
        <div className="bb-de">{p.tipo} · um presente {doDa(p.nome)}</div>
        <h3>{p.nome}</h3>
        <div className="bb-txt">{p.texto}</div>
        <div className="bb-ass"><img src={p.assinatura} alt={"Assinatura " + doDa(p.nome) + " " + primeiro(p.nome)} /><span>Debaixo do Baobá · 2026</span></div>
        <div className="bb-des" style={{ background: FITA_COR[p.fita], color: p.fita === 5 ? "#3b1d0f" : undefined }}><small>Desejo para 2027</small>{p.desejo}</div>
      </div> : <div className="hm-skeleton" style={{ height: 220 }} />)}
      {solto >= 3 && <button className="bb-btn fechar" onClick={onClose}>Fechar</button>}
    </div>
  </div>;
}

function Escrever({ meu, onCancel, onSaved }) {
  const [step, setStep] = useState(1), [d, setD] = useState({ tipo: "Reflexão", texto: "", desejo: "", fita: 0, pano: 0, sig: null }), [busy, setBusy] = useState(false), [erro, setErro] = useState("");
  const [sigAntiga, setSigAntiga] = useState(null);
  useEffect(() => {
    if (!meu) return;
    supabase.rpc("baoba_presente", { p_id: meu.id }).then(({ data }) => { if (data) { setD({ tipo: data.tipo, texto: data.texto, desejo: data.desejo, fita: data.fita, pano: data.pano, sig: data.assinatura }); setSigAntiga(data.assinatura); } });
  }, [meu?.id]);
  const set = (x) => setD((v) => ({ ...v, ...x }));
  const ok = step === 1 ? d.texto.trim().length >= 10 : step === 2 ? d.desejo.trim().length >= 3 : !!d.sig;
  const usarPergunta = (q) => set({ texto: (d.texto ? d.texto.trimEnd() + "\n\n" : "") + q + "\n" });
  const salvar = async () => {
    setBusy(true); setErro("");
    const { data, error } = await supabase.rpc("baoba_salvar", { p_tipo: d.tipo, p_texto: d.texto, p_desejo: d.desejo, p_fita: d.fita, p_pano: d.pano, p_assinatura: d.sig });
    setBusy(false);
    if (error) return setErro(err(error));
    onSaved(data, !meu);
  };
  return <div className="bb bb-w">
    <div className="bb-wtop"><h2>{TIT[step - 1][0]}</h2><p>{TIT[step - 1][1]}</p><div className="bb-steps">{[1, 2, 3].map((i) => <span key={i} className={i <= step ? "on" : ""} />)}</div></div>
    {step === 1 && <div className="bb-sec">
      <span className="bb-lbl">O que você quer deixar?</span>
      <div className="bb-chips">{TIPOS.map((t) => <button type="button" key={t} className="bb-chip" aria-pressed={d.tipo === t} onClick={() => set({ tipo: t })}>{t}</button>)}</div>
      <span className="bb-lbl">Sem saber por onde começar? Toque numa pergunta</span>
      <div className="bb-perg">{PERG[d.tipo].map((q, i) => <button type="button" key={q} onClick={() => usarPergunta(q)}><small>Pergunta {i + 1}</small>{q}</button>)}</div>
      <div className="bb-carta-ed"><div className="para">Para o Terreiro Pai Benedito do Congo,</div>
        <textarea maxLength={600} value={d.texto} onChange={(x) => set({ texto: x.target.value })} placeholder="Escreva aqui…" aria-label="Sua cartinha" /><span className="n">{d.texto.length}/600</span></div>
    </div>}
    {step === 2 && <div className="bb-sec">
      <label className="bb-lbl" htmlFor="bb-des">O que você deseja para o terreiro em 2027?</label>
      <input id="bb-des" className="bb-input" maxLength={90} value={d.desejo} onChange={(x) => set({ desejo: x.target.value })} placeholder="Que a casa siga firme…" />
      <span className="bb-lbl" style={{ marginTop: 16 }}>Escolha a cor da sua fita</span>
      <div className="bb-cores">{FITA_COR.map((c, i) => <button type="button" key={c} className="bb-cor" style={{ background: c }} aria-label={"Fita " + (i + 1)} aria-pressed={d.fita === i} onClick={() => set({ fita: i })} />)}</div>
      <div className="bb-prev-fita"><i style={{ background: FITA_COR[d.fita] }} /><p>{d.desejo ? "“" + d.desejo + "”" : "Sua fita vai ficar amarrada num galho do Baobá."}</p></div>
    </div>}
    {step === 3 && <div className="bb-sec">
      <span className="bb-lbl">Escolha o pano da trouxinha</span>
      <div className="bb-panos">{PANOS.map((n, i) => <button type="button" key={n} className="bb-pano" aria-pressed={d.pano === i} onClick={() => set({ pano: i })}><span dangerouslySetInnerHTML={{ __html: trouxaSvg(i) }} /><span>{n}</span></button>)}</div>
      <span className="bb-lbl">Assine com o dedo</span>
      <Assinatura inicial={sigAntiga} onChange={(sig) => set({ sig })} />
    </div>}
    {erro && <div className="gw-warning" style={{ margin: "0 16px" }}>{erro}</div>}
    <div className="bb-nav">
      <button className="bb-btn line" onClick={() => step === 1 ? onCancel() : setStep(step - 1)}>{step === 1 ? "Cancelar" : "Voltar"}</button>
      <button className="bb-btn" disabled={!ok || busy} onClick={() => step < 3 ? setStep(step + 1) : salvar()}>{step < 3 ? "Continuar" : busy ? "Pendurando…" : meu ? "Salvar meu presente" : "Pendurar no Baobá"}</button>
    </div>
  </div>;
}

function Assinatura({ inicial, onChange }) {
  const cv = useRef(null), st = useRef({ drawing: false, last: null, dirty: false }), [vazia, setVazia] = useState(!inicial);
  useEffect(() => {
    const c = cv.current, r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    c.width = r.width * dpr; c.height = r.height * dpr;
    const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 2.8;
    if (inicial) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height); img.src = inicial; setVazia(false); }
  }, [inicial]);
  const pos = (e) => { const r = cv.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // exporta menor (até 600 px de largura) para a assinatura não pesar
  const exportar = () => {
    const c = cv.current, w = Math.min(600, c.width), h = Math.round(c.height * w / c.width), o = document.createElement("canvas");
    o.width = w; o.height = h; o.getContext("2d").drawImage(c, 0, 0, w, h); return o.toDataURL("image/png");
  };
  const down = (e) => { st.current.drawing = true; st.current.last = pos(e); cv.current.setPointerCapture(e.pointerId); setVazia(false); };
  const move = (e) => { const s = st.current; if (!s.drawing) return; const p = pos(e), ctx = cv.current.getContext("2d"); ctx.beginPath(); ctx.moveTo(...s.last); ctx.lineTo(...p); ctx.stroke(); s.last = p; s.dirty = true; };
  const up = () => { const s = st.current; if (!s.drawing) return; s.drawing = false; if (s.dirty) onChange(exportar()); };
  const limpar = () => { const c = cv.current; c.getContext("2d").clearRect(0, 0, c.width, c.height); st.current.dirty = false; setVazia(true); onChange(null); };
  return <>
    <div className="bb-sig"><span className="x">×</span><div className="ln" />{vazia && <div className="ph">Sua assinatura aqui</div>}
      <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Quadro para assinar com o dedo" /></div>
    <div className="bb-row"><span className="muted small">Ela aparece no fim da sua cartinha.</span><button type="button" className="bb-btn line sm" onClick={limpar}>Limpar</button></div>
  </>;
}

// card da tela inicial
export function BaobaCard({ go }) {
  const [e] = useBaoba();
  if (!e || !e.aberto) return null;
  const ps = e.presentes || [], meu = ps.some((p) => p.meu);
  return <button type="button" className="bb-card" onClick={() => go("baoba")}>
    <Defs />
    <span className="bb-card-art"><svg viewBox="0 180 400 172" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cena(ps) }} /></span>
    <span className="bb-card-bd">
      <span className="bb-eb">{meu ? "✓ Presente deixado · até 06/01" : "Fim de ano na casa · até 06/01"}</span>
      <b className="bb-card-t">{meu ? "Seu presente está no Baobá" : "Debaixo do Baobá"}</b>
      <span className="bb-card-p">{meu ? `Já são ${ps.length} presentes da casa. Abra as trouxinhas e leia o que os irmãos deixaram.` : <>Deixe uma cartinha para a casa, amarre sua fita de desejo para 2027 e ganhe a <b>Semente para 2027</b>.</>}</span>
      <span className="bb-card-acts"><span className={"bb-btn sm" + (meu ? " verde" : "")}>{meu ? "Ler os presentes" : "Deixar meu presente"}</span><small>{ps.length} {ps.length === 1 ? "presente" : "presentes"}</small></span>
    </span>
  </button>;
}

// atalho em Conteúdos depois que o Baobá fecha
export function BaobaAtalho({ go }) {
  const [e] = useBaoba();
  if (!e || e.aberto || !(e.presentes || []).length) return null;
  return <button type="button" className="bb-atalho" onClick={() => go("baoba")}><span dangerouslySetInnerHTML={{ __html: SELO }} /><span><b>Debaixo do Baobá · 2026</b><small>Releia as cartinhas e os desejos da casa para 2027</small></span></button>;
}

