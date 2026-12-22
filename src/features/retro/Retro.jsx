// "Seu 2026 na casa": retrospectiva pessoal em cartões que passam sozinhos (estilo stories).
// Os números vêm de app.retrospectiva_2026(); cartões sem atividade não aparecem (ninguém vê "0").
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { orixaAsset, ORIXAS } from "../../orixaSymbols.jsx";
import { SELO_SVG, FITA_COR } from "../baoba/arte.js";
import "./retro.css";

const DUR = 6500;
const JEITOS = {
  mao: ["Mão na massa", "Turno, tarefa, panela, vassoura: quando a casa precisou, você estava lá."],
  roda: ["Voz da roda", "Você deu axé, comentou e postou. A conversa da casa passa por você."],
  saber: ["Sede de saber", "Você leu o que a casa publicou. A palavra dos Pais chega e fica em você."],
  presenca: ["Presença firme", "Gira marcada, você presente. A corrente conta com você."]
};
const dataCurta = (d) => new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
const curto = (n) => { const t = String(n || "").replace(/^Gira (de |na |do |da )?/i, "").replace(/^Festival dos Orixas/i, "Festival dos Orixás"); return t.charAt(0).toUpperCase() + t.slice(1); };
const fmt = (n) => String(n).replace(".", ",");

function Conta({ alvo, ativo }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!ativo) { setV(0); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(alvo); return; }
    let raf, ini = performance.now() + 350;
    const passo = (n) => { const p = Math.min(1, Math.max(0, (n - ini) / 1300)); setV(Math.round(alvo * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(passo); };
    raf = requestAnimationFrame(passo); return () => cancelAnimationFrame(raf);
  }, [alvo, ativo]);
  return <>{v}</>;
}

export function RetroTela({ go }) {
  const [d, setD] = useState(null), [i, setI] = useState(0), [pausado, setPausado] = useState(false), [aviso, setAviso] = useState("");
  useEffect(() => { supabase.rpc("retrospectiva_2026").then(({ data }) => setD(data || { aberta: false })); }, []);
  const cards = useMemo(() => d?.aberta ? montar(d) : [], [d]);
  const fill = useRef(null), acc = useRef(0), t0 = useRef(0), hold = useRef(null);
  useEffect(() => { acc.current = 0; t0.current = performance.now(); }, [i]);
  useEffect(() => {
    if (!cards.length) return;
    let raf;
    const loop = (n) => {
      if (!pausado) { const p = (acc.current + n - t0.current) / DUR; if (fill.current) fill.current.style.width = Math.min(100, p * 100) + "%"; if (p >= 1 && i < cards.length - 1) setI(i + 1); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [i, pausado, cards.length]);
  const pausa = (v) => { if (v === pausado) return; if (v) acc.current += performance.now() - t0.current; else t0.current = performance.now(); setPausado(v); };
  const ir = (n) => setI(Math.max(0, Math.min(cards.length - 1, n)));
  const down = () => { hold.current = setTimeout(() => { pausa(true); hold.current = "hold"; }, 280); };
  const up = (dir) => { if (hold.current === "hold") pausa(false); else { clearTimeout(hold.current); ir(i + dir); } hold.current = null; };
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 2600); return () => clearTimeout(t); }, [aviso]);
  useEffect(() => { const k = (e) => { if (e.key === "ArrowRight") ir(i + 1); if (e.key === "ArrowLeft") ir(i - 1); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); });

  if (!d) return <div className="rt-wrap"><div className="rt-phone rt-load" /></div>;
  if (!d.aberta) return <div className="card"><b>A retrospectiva abre na segunda, 28 de dezembro.</b><p className="muted small">Volte aqui para ver o seu 2026 na casa.</p><button className="btn" onClick={() => go("home")}>Voltar ao início</button></div>;
  const c = cards[i];
  const salvar = async () => {
    try {
      const blob = await desenharCartao(d);
      const file = new File([blob], "meu-2026-na-casa.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Meu 2026 na casa" }); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setAviso("Imagem salva.");
    } catch (e) { if (e?.name !== "AbortError") setAviso("Não consegui salvar a imagem. Tente de novo."); }
  };
  return <div className="rt-wrap">
    <div className={"rt-phone" + (c.claro ? " claro" : "")}>
      <div className="rt-bars">{cards.map((_, k) => <i key={k}><b ref={k === i ? fill : null} style={{ width: k < i ? "100%" : "0%" }} /></i>)}</div>
      <div className="rt-top"><span>Seu 2026 na casa</span>
        <span><button onClick={() => pausa(!pausado)} aria-label={pausado ? "Continuar" : "Pausar"}>{pausado ? "▶" : "❚❚"}</button><button onClick={() => go("home")} aria-label="Fechar">✕</button></span></div>
      <section key={i} className={"rt-card on " + c.cls}>{c.render({ d, salvar, deNovo: () => setI(0) })}</section>
      <div className="rt-zona e" onPointerDown={down} onPointerUp={() => up(-1)} onPointerLeave={() => { if (hold.current === "hold") pausa(false); else clearTimeout(hold.current); hold.current = null; }} />
      <div className="rt-zona d" onPointerDown={down} onPointerUp={() => up(1)} onPointerLeave={() => { if (hold.current === "hold") pausa(false); else clearTimeout(hold.current); hold.current = null; }} />
      {aviso && <div className="rt-toast">{aviso}</div>}
    </div>
  </div>;
}

function montar(d) {
  const L = [];
  const g = d.giras, m = d.mao, r = d.roda, l = d.leitura, ins = d.insignias;
  L.push({ cls: "c1", render: () => <>
    <div className="rt-faixa t0" style={{ top: 58 }} /><div className="rt-faixa t1" style={{ top: 110, animationDuration: "20s" }} />
    <img className="rt-marca rise d1" src={import.meta.env.BASE_URL + "marca-casa.png"} alt="Terreiro Pai Benedito do Congo" />
    <h1 className="rise d2">{d.nome}, esse foi o seu <em>2026</em> na casa.</h1>
    <p className="rise d3">Desde que o app chegou, em outubro, a casa guardou cada passo seu. Bora relembrar?</p>
    <div className="rt-tap rise d4">Toque para começar →</div></> });
  if (g.n > 0) {
    L.push({ cls: "c2", render: () => <>
      <div className="k rise d1">Giras</div>
      <div className="rt-num rise d1"><Conta alvo={g.n} ativo /></div>
      <div className="lab rise d2">{g.n === 1 ? "gira em que você esteve" : "giras em que você esteve"}</div>
      <div className="rt-chips">{g.lista.map((x, k) => <span key={k} className="rise" style={{ animationDelay: (0.9 + k * 0.28) + "s" }}>{curto(x.nome)}</span>)}</div>
      {g.media && <p className="pe rise d6">A média da casa foi de <b>{fmt(g.media)} giras</b>. {g.n > g.media ? "Você esteve acima." : g.n === Number(g.media) ? "Você esteve bem na média." : "Em 2027 tem mais."}</p>}
      <div className="rt-faixa t4 baixo" /></> });
    if (g.n >= 2) {
      const ini = g.lista[0], fim = g.lista[g.lista.length - 1], meio = g.lista.slice(1, -1).map((x) => curto(x.nome));
      L.push({ cls: "c3", claro: true, render: () => <>
        <div className="k rise d1">Seu caminho</div>
        <div className="rt-linha">
          <div className="marco rise d1"><small>Começou em</small><b>{ini.nome}</b><span>{dataCurta(ini.data)}</span></div>
          {meio.length > 0 && <div className="meio rise d3">no meio do caminho: {[...new Set(meio)].slice(0, 3).join(", ")}{meio.length > 3 ? "…" : ""}</div>}
          <div className="marco rise d4"><small>E fechou com</small><b>{fim.nome}</b><span>{dataCurta(fim.data)}</span></div>
        </div></> });
    }
  }
  const temMao = m.turnos + m.tarefas + m.subtarefas + m.itens > 0;
  if (temMao) {
    const itens = [[m.turnos, "turnos assumidos"], [m.tarefas, "tarefas concluídas"], [m.subtarefas, "subtarefas marcadas"], [m.itens, "itens levados para a gira"]].filter((x) => x[0] > 0);
    L.push({ cls: "c4", render: () => <>
      <div className="k rise d1">Mão na massa</div>
      <h2 className="rise d1">Suas mãos fizeram a casa <em>acontecer</em></h2>
      <div className="rt-grade">{itens.map(([n, t], k) => <div key={t} className={"rise d" + (k + 2)}><b><Conta alvo={n} ativo /></b><span>{t}</span></div>)}</div>
      <p className="pe rise d6">Cada vassoura, cada panela, cada vela acesa. Obrigado.</p></> });
  }
  if (r.dados + r.posts + r.comentarios > 0) {
    L.push({ cls: "c5", render: () => <>
      <div className="k rise d1">Sua voz na roda</div>
      <div className="rt-num rise d1"><Conta alvo={r.dados || r.recebidos} ativo /></div>
      <div className="lab rise d2">{r.dados ? "axés que você deu no mural" : "axés que você recebeu no mural"}</div>
      <div className="rt-vs">{[[r.dados ? r.recebidos : 0, "axés que você recebeu"], [r.posts, "posts"], [r.comentarios, "comentários"]].filter((x) => x[0] > 0).map(([n, t], k) => <div key={t} className={"rise d" + (k + 3)}><b><Conta alvo={n} ativo /></b><span>{t}</span></div>)}</div>
      <div className="rt-faixa t0 baixo" style={{ animationDirection: "reverse" }} /></> });
  }
  const lidos = l.conteudos + l.emi, total = l.total_conteudos + l.total_emi;
  if (lidos > 0) {
    const tudo = lidos >= total;
    L.push({ cls: "c6", render: () => <>
      <div className="k rise d1">Leitura</div>
      <div className="rt-livros">{Array.from({ length: Math.min(total, 24) }, (_, k) => <i key={k} style={{ height: (50 + ((k * 37) % 50)) + "%", background: k < Math.round(lidos / total * Math.min(total, 24)) ? ["#9fc1e0", "#d9952f", "#f4eee2", "#b04a2a"][k % 4] : "rgba(255,255,255,.12)", animationDelay: (0.2 + k * 0.08) + "s" }} />)}</div>
      <h2 className="rise d3">{tudo ? <>Você leu <em>tudo</em> o que a casa publicou.</> : <>Você leu <em>{lidos}</em> de {total} publicações da casa.</>}</h2>
      <p className="pe rise d4">{l.conteudos} {l.conteudos === 1 ? "conteúdo" : "conteúdos"} da casa e {l.emi} {l.emi === 1 ? "edição" : "edições"} da Ẹ̀mí Ìlú.{tudo ? " Nenhuma ficou para trás." : ""}</p>
      <div className="rt-faixa t3 baixo" /></> });
  }
  if (ins.n > 0) {
    L.push({ cls: "c7", claro: true, render: () => <>
      <div className="k rise d1">Insígnias</div>
      <div className="rt-num rise d1"><Conta alvo={ins.n} ativo /><small> de {ins.total}</small></div>
      <div className="lab rise d2">{ins.n === 1 ? "insígnia conquistada" : "insígnias conquistadas"}</div>
      <div className="rt-bolas">{Array.from({ length: ins.total }, (_, k) => <i key={k} className={k < ins.n ? "g" : ""} style={{ animationDelay: (0.8 + k * 0.05) + "s" }} />)}</div>
      {ins.rara && <div className="rt-rara rise d5">{ins.rara.badge === "semente2027" ? <span dangerouslySetInnerHTML={{ __html: SELO_SVG }} /> : <span className="ic">🏅</span>}
        <div><small>A mais rara</small><b>{String(ins.rara.nome).replace(/\s*\p{Extended_Pictographic}+$/u, "")}</b><span>{ins.rara.quantos === 1 ? "Só você tem." : `Só ${ins.rara.quantos} pessoas da casa têm.`}</span></div></div>}</> });
  }
  const [jt, jd] = JEITOS[d.jeito] || JEITOS.presenca, img = orixaAsset(d.orixa), nomeOrixa = (ORIXAS.find((o) => o[0] === d.orixa) || [])[1];
  L.push({ cls: "c8", render: () => <>
    <div className="k rise d1" style={{ textAlign: "center" }}>Seu jeito de ser casa</div>
    {img && <div className="rt-img rise d2"><img src={img} alt={nomeOrixa ? "Símbolo de " + nomeOrixa : ""} /></div>}
    <h2 className="rise d3">{jt}</h2>
    <p className="rise d4">{jd}</p></> });
  if (d.baoba) {
    L.push({ cls: "c9", claro: true, render: () => <>
      <div className="rt-galho" />
      <svg className="rt-fita" viewBox="0 0 60 230" aria-hidden="true"><path d="M26 0 C10 60 22 130 8 230 L24 214 L30 226 C40 140 30 60 36 0Z" fill={FITA_COR[d.baoba.fita] || FITA_COR[2]} /><path d="M32 0 C44 50 40 120 54 200 L42 192 L40 206 C30 130 34 60 28 0Z" fill={FITA_COR[d.baoba.fita] || FITA_COR[2]} style={{ filter: "brightness(.82)" }} /><circle cx="31" cy="4" r="8" fill={FITA_COR[d.baoba.fita] || FITA_COR[2]} /></svg>
      <div className="txt">
        <div className="k rise d1">Sua fita no Baobá</div>
        <h2 className="rise d2">“{d.baoba.desejo}”</h2>
        <p className="pe rise d3">Seu desejo para 2027 está amarrado lá, junto com o de quem caminhou com você.</p>
      </div></> });
  }
  const tarefasTot = m.tarefas + m.subtarefas;
  const resumo = [[g.n, g.n === 1 ? "gira" : "giras"], [tarefasTot, "tarefas e subtarefas"], [ins.n, "insígnias"], [r.dados, "axés no mural"], [lidos, "leituras"]].filter((x) => x[0] > 0).slice(0, 4);
  L.push({ cls: "c10", render: ({ salvar, deNovo }) => <>
    <div className="k rise d1">Seu 2026 em um cartão</div>
    <div className="rt-resumo rise d1"><div className="faixinha" /><div className="in">
      <div className="k">Terreiro Pai Benedito do Congo · 2026</div>
      <h2>{d.nome_completo}</h2>
      <div className="lin">{resumo.map(([n, t]) => <div key={t}><b>{n}</b><span>{t}</span></div>)}</div>
      <div className="jeito">{img && <img src={img} alt="" />}<div><b>{jt}</b>{d.desde && <span>na casa desde {d.desde}</span>}</div></div>
    </div></div>
    <div className="rt-acoes rise d2"><button className="a" onClick={salvar}>Salvar imagem</button><button className="b" onClick={deNovo}>Ver de novo</button></div></> });
  return L;
}

// Desenha o cartão-resumo numa imagem 1080x1350 para salvar ou compartilhar
export async function desenharCartao(d) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#2f4631"; x.fillRect(0, 0, W, H);
  const cores = ["#b04a2a", "#d9952f", "#3f5c41"], larg = [80, 44, 80];
  let px = 0, k = 0; while (px < W) { x.fillStyle = cores[k % 3]; x.fillRect(px, 0, larg[k % 3], 36); px += larg[k % 3]; k++; }
  x.fillStyle = "#d9952f"; x.font = "800 30px 'DM Sans', sans-serif"; x.fillText("SEU 2026 NA CASA", 90, 150);
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  x.fillStyle = "#f4eee2"; rr(90, 200, W - 180, 960, 48); x.fill();
  x.fillStyle = "#b04a2a"; x.font = "800 26px 'DM Sans', sans-serif"; x.fillText("TERREIRO PAI BENEDITO DO CONGO · 2026", 150, 290);
  x.fillStyle = "#231d17"; x.font = "700 76px Lora, Georgia, serif";
  const nome = d.nome_completo.length > 20 ? d.nome : d.nome_completo; x.fillText(nome, 150, 390);
  const m = d.mao, r = d.roda, l = d.leitura;
  const itens = [[d.giras.n, d.giras.n === 1 ? "gira" : "giras"], [m.tarefas + m.subtarefas, "tarefas e subtarefas"], [d.insignias.n, "insígnias"], [r.dados, "axés no mural"], [l.conteudos + l.emi, "leituras"]].filter((i) => i[0] > 0).slice(0, 4);
  itens.forEach(([n, t], i) => { const cx = 150 + (i % 2) * 400, cy = 530 + Math.floor(i / 2) * 200;
    x.fillStyle = "#3f5c41"; x.font = "700 110px Lora, Georgia, serif"; x.fillText(String(n), cx, cy);
    x.fillStyle = "#6d6050"; x.font = "700 32px 'DM Sans', sans-serif"; x.fillText(t, cx, cy + 50); });
  x.strokeStyle = "#dccfb8"; x.lineWidth = 3; x.beginPath(); x.moveTo(150, 930); x.lineTo(W - 150, 930); x.stroke();
  const img = orixaAsset(d.orixa);
  if (img) { try { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = img; }); x.drawImage(im, 150, 970, 130, 130); } catch (e) { /* sem imagem */ } }
  const [jt] = JEITOS[d.jeito] || JEITOS.presenca;
  x.fillStyle = "#231d17"; x.font = "700 52px Lora, Georgia, serif"; x.fillText(jt, 310, 1035);
  if (d.desde) { x.fillStyle = "#6d6050"; x.font = "500 32px 'DM Sans', sans-serif"; x.fillText("na casa desde " + d.desde, 310, 1085); }
  x.fillStyle = "#cfdcc8"; x.font = "600 30px 'DM Sans', sans-serif"; x.fillText("terreiropaibeneditodocongo.com.br", 90, 1250);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}

// card na tela inicial (até 31/01)
export function RetroCard({ go }) {
  const [d, setD] = useState(null);
  useEffect(() => { supabase.rpc("retrospectiva_2026").then(({ data }) => setD(data)); }, []);
  const hoje = new Date();
  if (!d?.aberta || hoje < new Date("2026-12-28T00:00:00-03:00") || hoje > new Date("2027-01-31T23:59:59-03:00")) return null;
  return <button type="button" className="rt-home" onClick={() => go("retro")}>
    <span className="rt-home-faixa" />
    <span className="rt-home-bd"><span className="k">Retrospectiva</span><b>{d.nome}, veja o seu 2026 na casa</b><span>Suas giras, suas tarefas, suas insígnias e o seu jeito de ser casa.</span></span>
    <span className="rt-home-go">▶</span>
  </button>;
}
