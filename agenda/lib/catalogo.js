// Regras de preço. O servidor sempre calcula o valor; o navegador só mostra.
export const GRUPOS = ['a', 'c', 'f', 'p']; // avulsos, combos, pai e filhos, produtos
/* Minutos de cada item. Sem tempo próprio: serviço 30, combo a soma dos serviços dele, família 30 por pessoa. Produto não ocupa a agenda. */
export const tempo = (x, cat) => x.g === 'p' ? 0 : x.t || (x.g === 'c' ? x.k.reduce((a, i) => a + (cat.find(y => y.id === i)?.t || 30), 0) : x.g === 'f' ? 30 * (1 + Math.min(6, Number(/(\d)\s*filh/i.exec(x.n)?.[1]) || 1)) : 30);
const r2 = v => Math.round(v * 100) / 100;

export function pedido(ids, cat) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 10 || new Set(ids).size !== ids.length) return null;
  const on = cat.filter(x => !x.off), de = g => on.filter(x => x.g === g), s = de('a'), c = de('c'), um = ids.map(i => on.find(x => x.id === i));
  if (um.some(x => !x)) return null;
  const fam = um.filter(x => x.g === 'f'), prod = um.filter(x => x.g === 'p');
  const partes = um.flatMap(x => x.g === 'c' ? x.k : x.g === 'a' ? [x.id] : []);
  if (new Set(partes).size !== partes.length || fam.length > 1 || (fam.length && partes.length)) return null;
  const pos = i => cat.findIndex(x => x.id === i); partes.sort((a, b) => pos(a) - pos(b));
  const conta = l => {
    if (!l.length) return { r: [], v: 0 };
    let m = null;
    for (const o of [...s.map(x => ({ ...x, k: [x.id] })), ...c]) if (o.k.includes(l[0]) && o.k.every(k => l.includes(k))) {
      const z = conta(l.filter(x => !o.k.includes(x))); if (!z) continue;
      const r = [o, ...z.r], v = r2(z.v + o.p);
      if (!m || v < m.v || (v === m.v && r.length < m.r.length)) m = { r, v };
    }
    return m;
  };
  const cp = conta(partes); if (!cp) return null;
  const tudo = [...cp.r, ...fam, ...prod], itens = tudo.map(x => ({ n: x.n, p: x.p }));
  return { itens, dur: tudo.reduce((a, x) => a + tempo(x, cat), 0), produto: !fam.length && !partes.length, valor: r2(itens.reduce((a, x) => a + x.p, 0)) };
}
