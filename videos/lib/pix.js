/* Pix copia e cola com valor. A chave é a que o dono cadastrou no painel. */
import { Erro, limpo } from './base.js';
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
const simples = (t, n) => String(t).normalize('NFD').replace(/[^A-Za-z0-9 .-]/g, '').trim().slice(0, n).trim();
export function crc(s) { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
export function codigo(p, valor) {
  const s = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', p.chave)) + campo('52', '0000') + campo('53', '986') + campo('54', valor.toFixed(2)) + campo('58', 'BR') + campo('59', simples(p.nome, 25)) + campo('60', simples(p.cidade, 15)) + campo('62', campo('05', '***')) + '6304';
  return s + crc(s);
}
export function confere(b) {
  const t = String(b.tipo ?? ''), v = String(b.chave ?? '').trim(), n = v.replace(/\D/g, ''); let k;
  if (t === 'celular') { const c = n.replace(/^55(?=\d{11}$)/, ''); k = /^[1-9]\d9\d{8}$/.test(c) && '+55' + c; }
  else if (t === 'cpf') k = /^\d{11}$/.test(n) && n;
  else if (t === 'cnpj') { const c = v.replace(/[.\/\s-]/g, '').toUpperCase(); k = /^[A-Z0-9]{12}\d\d$/.test(c) && c; }
  else if (t === 'email') k = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 77 && v.toLowerCase();
  else if (t === 'aleatoria') k = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) && v.toLowerCase();
  if (!k) throw new Erro('Confira a chave Pix e o tipo dela.');
  const nome = limpo(b.nome, 60), cidade = limpo(b.cidade, 40);
  if (!simples(nome, 25)) throw new Erro('Escreva o nome de quem recebe.'); if (!simples(cidade, 15)) throw new Erro('Escreva a cidade.');
  return { tipo: t, chave: k, nome, cidade };
}
