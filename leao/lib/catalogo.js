// Serviços e regras de preço. O servidor sempre calcula o valor; o navegador só mostra.
export const S = [{ id: 'corte', n: 'Corte de cabelo', p: 30 }, { id: 'barba', n: 'Barba', p: 17 }, { id: 'sob', n: 'Sobrancelha', p: 15 }, { id: 'pez', n: 'Pezinho do cabelo', p: 15 }];
export const C = [{ id: 'cb', n: 'Cabelo e barba', p: 45, k: ['corte', 'barba'] }, { id: 'cbs', n: 'Cabelo, barba e sobrancelha', p: 55, k: ['corte', 'barba', 'sob'] }, { id: 'cs', n: 'Cabelo e sobrancelha', p: 40, k: ['corte', 'sob'] }, { id: 'bs', n: 'Barba e sobrancelha', p: 25, k: ['barba', 'sob'] }, { id: 'sp', n: 'Sobrancelha e pezinho', p: 20, k: ['sob', 'pez'] }];
export const F = [{ id: 'f1', n: 'Pai e 1 filho', p: 60 }, { id: 'f2', n: 'Pai e 2 filhos', p: 90 }, { id: 'f3', n: 'Pai e 3 filhos', p: 120 }, { id: 'f4', n: 'Pai e 4 filhos', p: 150 }, { id: 'pf', n: 'Cabelo e barba do pai, corte do filho', p: 75 }];
export const G = [{ id: 'gel', n: 'Gel efeito molhado', p: 17 }];
export const TODOS = [...S, ...C, ...F, ...G];

export function pedido(ids, precos, off) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 6 || new Set(ids).size !== ids.length) return null;
  const com = l => l.map(s => ({ ...s, p: precos[s.id] ?? s.p }));
  const s = com(S), c = com(C), f = com(F), g = com(G), um = [...s, ...c, ...f, ...g];
  if (ids.some(i => off[i] || !um.some(x => x.id === i))) return null;
  const fam = f.filter(x => ids.includes(x.id)), gel = g.filter(x => ids.includes(x.id));
  const partes = ids.flatMap(i => c.find(x => x.id === i)?.k || (s.some(x => x.id === i) ? [i] : []));
  if (new Set(partes).size !== partes.length || fam.length > 1 || (fam.length && partes.length) || (!fam.length && !partes.length && !gel.length)) return null;
  partes.sort((a, b) => S.findIndex(x => x.id === a) - S.findIndex(x => x.id === b));
  const conta = l => {
    if (!l.length) return { r: [], v: 0 };
    let m = null;
    for (const o of [...s.map(x => ({ ...x, k: [x.id] })), ...c]) if (o.k.includes(l[0]) && o.k.every(k => l.includes(k))) {
      const z = conta(l.filter(x => !o.k.includes(x))), r = [o, ...z.r], v = z.v + o.p;
      if (!m || v < m.v || (v === m.v && r.length < m.r.length)) m = { r, v };
    }
    return m;
  };
  const itens = [...conta(partes).r, ...fam, ...gel].map(x => ({ n: x.n, p: x.p }));
  return { itens, produto: !fam.length && !partes.length, valor: itens.reduce((a, x) => a + x.p, 0) };
}
