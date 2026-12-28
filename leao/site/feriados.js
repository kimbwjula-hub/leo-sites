// Feriados nacionais, os de Pernambuco e o São João. Usado pela tela e pelo servidor.
const FIXOS = { '01-01': 'Ano Novo', '03-06': 'Data Magna de Pernambuco', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '06-24': 'São João', '09-07': 'Independência', '10-12': 'Nossa Senhora Aparecida', '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal' };
function pascoa(a) { const c = a / 100 | 0, n = a % 19, k = (c - 17) / 25 | 0; let i = c - (c / 4 | 0) - ((c - k) / 3 | 0) + 19 * n + 15; i %= 30; i -= (i / 28 | 0) * (1 - (i / 28 | 0) * (29 / (i + 1) | 0) * ((21 - n) / 11 | 0)); let j = a + (a / 4 | 0) + i + 2 - c + (c / 4 | 0); j %= 7; const l = i - j, m = 3 + ((l + 40) / 44 | 0); return Date.UTC(a, m - 1, l + 28 - 31 * (m / 4 | 0)); }
export function feriado(iso) {
  const f = FIXOS[iso.slice(5)]; if (f) return f;
  return { '-47': 'Carnaval', '-2': 'Sexta-feira Santa', 60: 'Corpus Christi' }[Math.round((Date.parse(iso + 'T00:00:00Z') - pascoa(+iso.slice(0, 4))) / 864e5)] || '';
}
