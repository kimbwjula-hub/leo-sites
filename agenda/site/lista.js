// Transforma a lista que o barbeiro manda ("Corte 30", "Barba - R$ 20,00") em serviços, combos e produtos.
const liso = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(de|do|da|o|a|simples|masculino|combo|pacote)\b/g, ' ').replace(/\s+/g, ' ').trim();
const PROD = /\b(pomada|gel|oleo|shampoo|xampu|cera|minoxidil|balm|condicionador|perfume|creme|locao|spray|pente|kit|refrigerante|cerveja|agua)\b/;
const tipo = t => /^(corte|cabelo)/.test(t) ? 'corte' : t;
export const PADRAO = 'Corte 30\nBarba 20\nSobrancelha 10\nCorte e barba 45\nCorte e sobrancelha 35\nCorte, barba e sobrancelha 55';
export function lerLista(texto) {
  const itens = [], erros = [], vistos = new Set();
  for (const bruta of String(texto ?? '').split(/\n|;/)) {
    const l = bruta.replace(/[\p{Extended_Pictographic}\uFE0F\u200d•▪️*_]/gu, ' ').replace(/\s+/g, ' ').trim(); if (!l) continue;
    const m = /^(?:\d+[.)]\s*)?(.*?)[\s:.\-–—=>|]*(?:R\s?\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?)\s*(?:reais|real|r\$)?\s*$/i.exec(l);
    const n = m && m[1].replace(/\s*(r\$)?\s*$/i, '').trim(), p = m && Number(/\.\d{3}/.test(m[2]) ? m[2].replace(/\./g, '').replace(',', '.') : m[2].replace(',', '.'));
    if (!m || n.length < 2 || !(p >= 1 && p <= 10000)) { erros.push(l.slice(0, 60)); continue; }
    const nome = (n[0].toUpperCase() + n.slice(1)).slice(0, 60), ch = nome.toLowerCase(); if (vistos.has(ch)) continue; vistos.add(ch);
    itens.push({ id: 'i' + itens.length, n: nome, p, g: 'a' });
  }
  const div = t => t.split(/\s*(?:\+|,|\/|&|\be\b|\bcom\b|\bmais\b)\s*/i).map(liso).filter(Boolean).map(tipo);
  for (const x of itens) { const t = liso(x.n); x.g = PROD.test(t) ? 'p' : /\b(filho|filha|filhos|filhas)\b/.test(t) && /\b(pai|mae)\b/.test(t) ? 'f' : 'a'; x.d = x.g === 'a' ? div(x.n) : []; }
  const um = itens.filter(x => x.g === 'a' && x.d.length === 1), feitos = new Set();
  for (const x of itens) if (x.g === 'a' && x.d.length > 1) {
    const k = [...new Set(x.d.map(t => (um.find(u => u.d[0] === t) || um.find(u => u.d[0].startsWith(t) || t.startsWith(u.d[0])))?.id))];
    if (k.length !== x.d.length || k.includes(undefined)) continue; // junta algo que não está na lista: fica como serviço
    const soma = k.reduce((a, i) => a + um.find(u => u.id === i).p, 0), ch = [...k].sort().join();
    if (x.p > soma || feitos.has(ch)) continue;
    feitos.add(ch); x.g = 'c'; x.k = itens.filter(y => k.includes(y.id)).map(y => y.id);
  }
  return { itens: itens.map(({ d, ...x }) => x), erros };
}
