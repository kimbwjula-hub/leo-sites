// Funil Barbearia · rastreio de cada visitante (D1: binding DB, senha: ADMIN_PASS)
const TZ = 3 * 3600000; // America/Bahia = UTC-3, sem horário de verão
const ETAPAS = ["Início", "Nome", "Serviços", "WhatsApp", "Montando", "Prévia do site"];
let pronto = false;

async function setup(db) {
  if (pronto) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS fb_dev (
      id TEXT PRIMARY KEY, fp TEXT, first INTEGER, last INTEGER,
      sessions INTEGER DEFAULT 0, secs INTEGER DEFAULT 0, nev INTEGER DEFAULT 0,
      city TEXT, region TEXT, country TEXT, device TEXT, os TEXT, browser TEXT, model TEXT, screen TEXT, lang TEXT,
      src TEXT, camp TEXT, ad TEXT, ref TEXT, fbclid INTEGER DEFAULT 0,
      step_max INTEGER DEFAULT 0, step_last INTEGER DEFAULT 0, last_ev TEXT,
      nome TEXT, servicos TEXT, zap TEXT, vp INTEGER DEFAULT 0, cta INTEGER DEFAULT 0, pay INTEGER DEFAULT 0,
      st TEXT, nota TEXT, teste INTEGER DEFAULT 0, fora INTEGER DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS fb_ev (id INTEGER PRIMARY KEY AUTOINCREMENT, did TEXT, sid TEXT, ts INTEGER, t TEXT, s INTEGER, l TEXT, v TEXT)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS fb_ev_did ON fb_ev(did, ts)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS fb_dev_last ON fb_dev(last)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS fb_dev_first ON fb_dev(first)`),
  ]);
  pronto = true;
}

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const cut = (v, n) => (v == null ? null : String(v).trim().slice(0, n)) || null;
const int = (v, d = 0) => (Number.isFinite(+v) ? Math.trunc(+v) : d);

const IPH = { "iPhone12,1": "iPhone 11", "iPhone12,3": "iPhone 11 Pro", "iPhone12,5": "iPhone 11 Pro Max", "iPhone12,8": "iPhone SE", "iPhone13,1": "iPhone 12 mini", "iPhone13,2": "iPhone 12", "iPhone13,3": "iPhone 12 Pro", "iPhone13,4": "iPhone 12 Pro Max", "iPhone14,4": "iPhone 13 mini", "iPhone14,5": "iPhone 13", "iPhone14,2": "iPhone 13 Pro", "iPhone14,3": "iPhone 13 Pro Max", "iPhone14,6": "iPhone SE", "iPhone14,7": "iPhone 14", "iPhone14,8": "iPhone 14 Plus", "iPhone15,2": "iPhone 14 Pro", "iPhone15,3": "iPhone 14 Pro Max", "iPhone15,4": "iPhone 15", "iPhone15,5": "iPhone 15 Plus", "iPhone16,1": "iPhone 15 Pro", "iPhone16,2": "iPhone 15 Pro Max", "iPhone17,3": "iPhone 16", "iPhone17,4": "iPhone 16 Plus", "iPhone17,1": "iPhone 16 Pro", "iPhone17,2": "iPhone 16 Pro Max", "iPhone17,5": "iPhone 16e" };

function lerUA(ua) {
  const r = { device: "Computador", os: null, browser: null, model: null };
  let m;
  if (/iPhone/i.test(ua)) { r.device = "iPhone"; m = ua.match(/OS (\d+)[_.](\d+)/); r.os = "iOS" + (m ? " " + m[1] + "." + m[2] : ""); }
  else if (/iPad/i.test(ua)) { r.device = "iPad"; r.os = "iPadOS"; }
  else if (/Android/i.test(ua)) { r.device = /Mobile/i.test(ua) ? "Android" : "Tablet Android"; m = ua.match(/Android (\d+)/); r.os = "Android" + (m ? " " + m[1] : ""); }
  else if (/Windows/i.test(ua)) r.os = "Windows";
  else if (/Mac OS X/i.test(ua)) r.os = "Mac";
  else if (/Linux/i.test(ua)) r.os = "Linux";
  if (/Instagram/i.test(ua)) r.browser = "Instagram";
  else if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) r.browser = "Facebook";
  else if (/WhatsApp/i.test(ua)) r.browser = "WhatsApp";
  else if (/SamsungBrowser/i.test(ua)) r.browser = "Samsung Internet";
  else if (/EdgA?\//i.test(ua)) r.browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) r.browser = "Opera";
  else if (/Firefox|FxiOS/i.test(ua)) r.browser = "Firefox";
  else if (/CriOS|Chrome/i.test(ua)) r.browser = "Chrome";
  else if (/Safari/i.test(ua)) r.browser = "Safari";
  if ((m = ua.match(/FBDV\/([^;\]]+)/))) r.model = IPH[m[1]] || m[1];
  else if ((m = ua.match(/Instagram [\d.]+ Android \([^;]+;[^;]+;[^;]+;\s*([^;]+);\s*([^;]+);/))) r.model = (m[1] + " " + m[2]).trim();
  else if ((m = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)) && m[1] !== "K") r.model = m[1].trim();
  return r;
}

const TIPOS_SEM_ACAO = { saiu: 1, voltou: 1, rolou: 1 };

async function receber(request, db) {
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const id = cut(b.id, 48);
  if (!id || !/^[a-z0-9]{8,48}$/i.test(id)) return json({ ok: false }, 400);
  const now = Date.now(), cn = int(b.n, now);
  const evs = (Array.isArray(b.e) ? b.e : []).slice(0, 60).map((e) => ({
    t: cut(e && e.t, 20) || "acao", l: cut(e && e.l, 140), v: cut(e && e.v, 500),
    s: Math.max(0, Math.min(5, int(e && e.s))),
    ts: now - Math.max(0, Math.min(600000, cn - int(e && e.ts, cn))),
  }));
  const cf = request.cf || {}, ua = request.headers.get("user-agent") || "", u = lerUA(ua), m = b.m || {};
  const sid = cut(b.sid, 48);
  const st = [];

  st.push(db.prepare(`INSERT INTO fb_dev (id, fp, first, last, city, region, country, device, os, browser, model, screen, lang, src, camp, ad, ref, fbclid, teste)
    VALUES (?1,?2,?3,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18)
    ON CONFLICT(id) DO UPDATE SET fp=COALESCE(excluded.fp,fp), city=COALESCE(excluded.city,city), region=COALESCE(excluded.region,region),
      country=COALESCE(excluded.country,country), device=COALESCE(device,excluded.device), os=COALESCE(os,excluded.os), browser=COALESCE(browser,excluded.browser),
      model=COALESCE(excluded.model,model), screen=COALESCE(excluded.screen,screen), lang=COALESCE(excluded.lang,lang),
      src=COALESCE(src,excluded.src), camp=COALESCE(camp,excluded.camp), ad=COALESCE(ad,excluded.ad), ref=COALESCE(ref,excluded.ref),
      fbclid=MAX(fbclid,excluded.fbclid), teste=MAX(teste,excluded.teste)`)
    .bind(id, cut(b.fp, 24), now, cut(cf.city, 60), cut(cf.regionCode || cf.region, 40), cut(cf.country, 4), u.device, u.os, u.browser,
      cut(m.model, 60) || u.model, cut(m.scr, 20), cut(m.lang, 12), cut(m.src, 60), cut(m.camp, 120), cut(m.ad, 120), cut(m.ref, 200),
      m.fbclid ? 1 : 0, m.teste ? 1 : 0));

  let stepLast = null, stepMax = null, nome = null, zap = null, svc = null, cta = 0, pay = 0, vp = 0, views = 0, ultimo = null;
  for (const e of evs) {
    st.push(db.prepare("INSERT INTO fb_ev (did, sid, ts, t, s, l, v) VALUES (?1,?2,?3,?4,?5,?6,?7)").bind(id, sid, e.ts, e.t, e.s, e.l, e.v));
    if (e.t === "etapa") { stepLast = e.s; stepMax = Math.max(stepMax || 0, e.s); }
    if (e.t === "nome" && e.v) nome = e.v.slice(0, 60);
    if (e.t === "whats" && e.v && /^\d{10,13}$/.test(e.v)) zap = e.v;
    if (e.t === "servicos" && e.v) svc = e.v;
    if (e.t === "cta") cta++;
    if (e.t === "pagar") pay++;
    if (e.t === "preco_visto") vp = 1;
    if (e.t === "entrou") views++;
    if (!TIPOS_SEM_ACAO[e.t] && e.l) ultimo = e.l;
  }
  const dt = Math.max(0, Math.min(300, int(b.dt)));
  st.push(db.prepare(`UPDATE fb_dev SET last=?2, nev=nev+?3, secs=secs+?4, sessions=sessions+?5,
      step_last=COALESCE(?6,step_last), step_max=MAX(step_max,COALESCE(?7,0)), nome=COALESCE(?8,nome), zap=COALESCE(?9,zap),
      servicos=COALESCE(?10,servicos), cta=cta+?11, pay=pay+?12, vp=MAX(vp,?13), last_ev=COALESCE(?14,last_ev), fora=?15 WHERE id=?1`)
    .bind(id, now, evs.length, dt, views, stepLast, stepMax, nome, zap, svc, cta, pay, vp, ultimo, evs.length && evs[evs.length - 1].t === "saiu" ? 1 : 0));
  await db.batch(st);
  return json({ ok: true });
}

function periodo(url) {
  const q = url.searchParams, now = Date.now();
  const from = int(q.get("from"), 0), to = int(q.get("to"), now + 60000) || now + 60000;
  return { from, to, now };
}
const FILTRO = "teste=0 AND COALESCE(st,'')<>'teste' AND last>=?1 AND first<?2";

async function stats(url, db) {
  const { from, to, now } = periodo(url);
  const dia = to - from <= 86400000 + 1000 && from > 0;
  const passo = dia ? 3600000 : 86400000;
  const q = (sql, ...a) => db.prepare(sql).bind(from, to, ...a);
  const [tot, onl, porEtapa, serie, cidades, aparelhos, navegadores, origem, sv, tempo] = await db.batch([
    q(`SELECT COUNT(*) vis, SUM(step_max>=1) e1, SUM(step_max>=2) e2, SUM(step_max>=3) e3, SUM(step_max>=5) e5,
        SUM(nome IS NOT NULL) nome, SUM(zap IS NOT NULL) zap, SUM(vp>0) vp, SUM(cta>0) cta, SUM(pay>0) pay,
        SUM(sessions>1) volta, AVG(secs) secs FROM fb_dev WHERE ${FILTRO}`),
    db.prepare("SELECT COUNT(*) n FROM fb_dev WHERE last>=?1 AND fora=0 AND teste=0 AND COALESCE(st,'')<>'teste'").bind(now - 75000),
    q(`SELECT step_last s, COUNT(*) n FROM fb_dev WHERE ${FILTRO} AND cta=0 AND last<?3 GROUP BY step_last`, now - 300000),
    q(`SELECT CAST((first-?3)/?4 AS INTEGER) b, COUNT(*) n, SUM(zap IS NOT NULL) z FROM fb_dev WHERE ${FILTRO} AND first>=?1 GROUP BY b`, TZ, passo),
    q(`SELECT COALESCE(city,'Desconhecida') city, COALESCE(region,'') region, COUNT(*) n, SUM(zap IS NOT NULL) z FROM fb_dev WHERE ${FILTRO} GROUP BY city, region ORDER BY n DESC LIMIT 12`),
    q(`SELECT COALESCE(device,'?') k, COUNT(*) n, SUM(zap IS NOT NULL) z FROM fb_dev WHERE ${FILTRO} GROUP BY k ORDER BY n DESC`),
    q(`SELECT COALESCE(browser,'Outro') k, COUNT(*) n, SUM(zap IS NOT NULL) z FROM fb_dev WHERE ${FILTRO} GROUP BY k ORDER BY n DESC LIMIT 8`),
    q(`SELECT COALESCE(ad, camp, src, CASE WHEN fbclid=1 THEN 'Meta (sem utm)' WHEN ref IS NOT NULL AND ref<>'' THEN 'Link de outro site' ELSE 'Direto' END) k,
        COUNT(*) n, SUM(zap IS NOT NULL) z, SUM(cta>0) c FROM fb_dev WHERE ${FILTRO} GROUP BY k ORDER BY n DESC LIMIT 12`),
    q(`SELECT servicos FROM fb_dev WHERE ${FILTRO} AND servicos IS NOT NULL LIMIT 5000`),
    q(`SELECT secs FROM fb_dev WHERE ${FILTRO} ORDER BY secs LIMIT 20000`),
  ]);
  const cont = {};
  for (const r of sv.results) for (const p of String(r.servicos).split(" · ")) {
    const mm = p.match(/^(.*?)(?: \(R\$ ([\d,]+)\))?$/); if (!mm || !mm[1]) continue;
    const k = mm[1]; cont[k] = cont[k] || { k, n: 0, precos: [] }; cont[k].n++;
    if (mm[2]) cont[k].precos.push(parseFloat(mm[2].replace(",", ".")));
  }
  const servicos = Object.values(cont).sort((a, b) => b.n - a.n).map((x) => {
    const p = x.precos.sort((a, b) => a - b);
    return { k: x.k, n: x.n, med: p.length ? p[Math.floor(p.length / 2)] : null };
  });
  const sc = tempo.results.map((r) => r.secs);
  return json({
    now, from, to, passo, off: TZ, tot: tot.results[0], online: onl.results[0].n,
    mediana: sc.length ? sc[Math.floor(sc.length / 2)] : 0,
    pararam: porEtapa.results, serie: serie.results, cidades: cidades.results, aparelhos: aparelhos.results,
    navegadores: navegadores.results, origem: origem.results, servicos,
  });
}

const COLS = "id, fora, fp, first, last, sessions, secs, nev, city, region, country, device, os, browser, model, screen, src, camp, ad, fbclid, step_max, step_last, last_ev, nome, servicos, zap, vp, cta, pay, st, nota, teste";

async function lista(url, db) {
  const { from, to } = periodo(url), q = url.searchParams;
  const f = q.get("f") || "todos", busca = cut(q.get("q"), 60), lim = Math.min(500, Math.max(1, int(q.get("limit"), 200)));
  let w = "last>=?1 AND first<?2";
  if (f !== "teste") w += " AND teste=0 AND COALESCE(st,'')<>'teste'"; else w += " AND (teste=1 OR st='teste')";
  if (f === "zap") w += " AND zap IS NOT NULL";
  if (f === "semzap") w += " AND zap IS NULL";
  if (f === "cta") w += " AND cta>0";
  if (f === "online") w += " AND fora=0 AND last>=" + (Date.now() - 75000);
  const a = [from, to];
  if (busca) { w += " AND (nome LIKE ?3 OR zap LIKE ?3 OR city LIKE ?3 OR model LIKE ?3 OR ad LIKE ?3 OR id LIKE ?3)"; a.push("%" + busca + "%"); }
  const r = await db.prepare(`SELECT ${COLS} FROM fb_dev WHERE ${w} ORDER BY last DESC LIMIT ${lim}`).bind(...a).all();
  return json({ rows: r.results });
}

async function aparelho(url, db) {
  const id = cut(url.searchParams.get("id"), 48);
  if (!id) return json({ error: "id" }, 400);
  const [d, e] = await db.batch([
    db.prepare(`SELECT ${COLS}, ref, lang FROM fb_dev WHERE id=?1`).bind(id),
    db.prepare("SELECT sid, ts, t, s, l, v FROM fb_ev WHERE did=?1 ORDER BY ts, id LIMIT 3000").bind(id),
  ]);
  if (!d.results[0]) return json({ error: "não encontrado" }, 404);
  const fp = d.results[0].fp;
  const irmaos = fp ? (await db.prepare("SELECT id, last, browser FROM fb_dev WHERE fp=?1 AND id<>?2 LIMIT 5").bind(fp, id).all()).results : [];
  return json({ dev: d.results[0], ev: e.results, irmaos });
}

async function marcar(request, db) {
  let b; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const id = cut(b.id, 48), st = ["novo", "chamado", "cliente", "perdido", "teste"].includes(b.st) ? b.st : null;
  if (!id) return json({ ok: false }, 400);
  await db.prepare("UPDATE fb_dev SET st=COALESCE(?2,st), nota=COALESCE(?3,nota) WHERE id=?1").bind(id, st, b.nota == null ? null : String(b.nota).slice(0, 500)).run();
  return json({ ok: true });
}

async function planilha(url, db) {
  const { from, to } = periodo(url);
  const r = await db.prepare(`SELECT ${COLS} FROM fb_dev WHERE ${FILTRO} ORDER BY last DESC LIMIT 20000`).bind(from, to).all();
  const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const dt = (t) => (t ? new Date(t).toLocaleString("pt-BR", { timeZone: "America/Bahia" }) : "");
  const head = ["Primeira visita", "Última atividade", "Nome da barbearia", "WhatsApp", "Serviços", "Parou em", "Última ação", "Viu o preço", "Clicou colocar no ar", "Foi pagar", "Cidade", "Estado", "Aparelho", "Modelo", "Sistema", "Navegador", "Anúncio", "Campanha", "Visitas", "Tempo (s)", "Status", "Nota", "ID do aparelho"];
  const linhas = r.results.map((d) => [dt(d.first), dt(d.last), d.nome, d.zap, d.servicos, ETAPAS[d.step_last] || "", d.last_ev, d.vp ? "sim" : "", d.cta ? "sim" : "", d.pay ? "sim" : "", d.city, d.region, d.device, d.model, d.os, d.browser, d.ad, d.camp, d.sessions, d.secs, d.st, d.nota, d.id].map(q).join(";"));
  return new Response("\ufeff" + head.map(q).join(";") + "\n" + linhas.join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=funil-barbearia.csv", "cache-control": "no-store" },
  });
}

export async function onRequest({ request, env, params }) {
  const db = env.DB;
  if (!db) return json({ error: "banco não configurado" }, 500);
  await setup(db);
  const path = (params.path || []).join("/"), url = new URL(request.url);
  if (path === "t" && request.method === "POST") return receber(request, db);

  const senha = request.headers.get("x-admin-pass");
  if (!env.ADMIN_PASS || senha !== env.ADMIN_PASS) return json({ error: "senha" }, 401);
  if (path === "stats") return stats(url, db);
  if (path === "lista") return lista(url, db);
  if (path === "aparelho") return aparelho(url, db);
  if (path === "marcar" && request.method === "POST") return marcar(request, db);
  if (path === "csv") return planilha(url, db);
  return json({ error: "não encontrado" }, 404);
}
