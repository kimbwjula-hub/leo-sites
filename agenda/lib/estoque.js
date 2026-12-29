// Fotos prontas (Unsplash, uso livre) para a barbearia já nascer bonita. Saem do nosso endereço e ficam guardadas na rede da Cloudflare.
export const ESTOQUE = {
  capa1: '1585747860715-2ba37e788b70', capa2: '1536520002442-39764a41e987', capa3: '1593702295094-aea22597af65', capa4: '1773904215697-e6c21fc27ac2',
  corte: '1783908688260-0c47404926f3', barba: '1599011176306-4a96f1516d4d', sob: '1768742466927-42153b867e8b', pez: '1772442088712-df1780cbb709',
  cb: '1630827020718-3433092696e7', cs: '1562004760-aceed7bb0fe3', cbs: '1635273051937-a0ddef9573b6', prod: '1587909209111-5097ee578ec3'
};
export const CAPAS = ['capa1', 'capa2', 'capa3', 'capa4'];
export const doEstoque = k => '/api/estoque/' + k;
/* escolhe a foto pelo nome do serviço */
export function fotoDe(x) {
  const t = x.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), c = /corte|cabelo|degrade|fade|maquina|tesoura/.test(t), b = /barba/.test(t), s = /sobrancelha/.test(t);
  if (x.g === 'p') return /pomada|cera|gel|pasta|pente/.test(t) ? 'prod' : '';
  if (x.g === 'f') return '';
  return c && b && s ? 'cbs' : c && b ? 'cb' : c && s ? 'cs' : b ? 'barba' : s ? 'sob' : /pezinho|acabamento|nuca/.test(t) ? 'pez' : c ? 'corte' : '';
}
export async function serve(k, req, depois) {
  if (!Object.hasOwn(ESTOQUE, k)) return new Response('', { status: 404 });
  const ca = globalThis.caches?.default, ch = new Request(new URL('/api/estoque/' + k, req.url)), tem = await ca?.match(ch); if (tem) return tem;
  const u = `https://images.unsplash.com/photo-${ESTOQUE[k]}?${k.startsWith('capa') ? 'w=1000&h=750' : 'w=675&h=506'}&fit=crop&q=70&fm=webp`;
  let r; for (let i = 0; i < 2 && !r?.ok; i++) r = await fetch(u).catch(() => null);
  if (!r?.ok) return new Response(null, { status: 302, headers: { location: u, 'cache-control': 'no-store' } }); // falhou aqui: o celular busca direto
  const s = new Response(r.body, { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  if (ca) depois(ca.put(ch, s.clone())); return s;
}
/* Amostra: tudo já definido. Preços só para mostrar. */
export const LISTA = [['corte', 'Corte de cabelo', 35, 'a', 30], ['barba', 'Barba', 25, 'a', 30], ['sob', 'Sobrancelha', 15, 'a', 10], ['pez', 'Pezinho', 15, 'a', 15],
  ['cb', 'Corte e barba', 55, 'c', 0, ['corte', 'barba']], ['cs', 'Corte e sobrancelha', 45, 'c', 0, ['corte', 'sob']], ['cbs', 'Corte, barba e sobrancelha', 65, 'c', 0, ['corte', 'barba', 'sob']], ['prod', 'Pomada modeladora', 30, 'p', 0]]
  .map(([id, n, p, g, t, k]) => ({ id, n, p, g, e: id, ...(t && t !== 30 ? { t } : {}), ...(k ? { k } : {}) }));
export const HORARIO = [[], ...Array(6).fill([[540, 720], [840, 1140]])];
/* QR de mentira: quem ler vê só um aviso, sem cobrança */
export const PIX = { qr: 'AMOSTRA: este Pix não cobra nada', img: 'iVBORw0KGgoAAAANSUhEUgAAAMYAAADGAQAAAACh4MLwAAABhklEQVR42u2YsY1cMQxE319+4EJ+wAVcKdwOXNN2xivFBRzAHx7AxTjQ7jqxE0cMTlAgSAkx5AyH2sTf1/3Cv9b3C6ACsIp2STItIKNHRB2S8NsOnNt9u5qkmoDbDmwEoHPrA2v287DPSdk+r7trJybV2/469XnY52Hnz0lcCElWgSee7TJJNYELf3j62oN46pLU0IDf7geSpJyS0woIPF8wTsmpUoVqwfXUXteQerPCKlTgUgWeNoULsUpORYMkU0pTcFOFrcwqm2jXDJ4+9K1dDVYhCcJG4HbBb/t5ffu1vVU0wIcVfV6HaEi7pIQwZQOeczRkRSUlniom1RvtKeWjsSobbAhPJVgSB55SmjRD3y5AE1/v+nrPPq87wEePmReagCW8uS7n5HQ1BTwhIFRjYnv6N1U0NGE1xIe85qy8H+yeVjRxP6Z4chZWyof2EmN6fawGao+etRzdFA1h6YYnLisgtmPKDCjYic2Lc+ud+4/qfdR/CCrs6c97hCffvv+4/uvlN4LkT0yMA+x8AAAAAElFTkSuQmCC' };
