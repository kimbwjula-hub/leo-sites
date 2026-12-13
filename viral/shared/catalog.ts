// Tipos e catálogo de EXEMPLO, usados pelo app e pelas funções de servidor.

export interface Product {
  id: string
  name: string
  category: string
  shop: string
  price: number
  rating: number
  sales: number
  revenue: number
  weekVsMonth: number
  description: string
  highlights: string[]
  image?: string
  url?: string
}

export interface Idea { titulo: string; conceito: string; cenario: string; mostrar: string[] }
export interface Line { estilo: string; texto: string }
export interface ScriptPackage {
  ideias: Idea[]
  gancho: Line[]
  corpo: Line[]
  chamada: Line[]
  dicas: string[]
  fonte: 'ia' | 'modelo'
}

export const CATEGORIES = ['Beleza', 'Casa', 'Cozinha', 'Moda', 'Eletrônicos', 'Saúde', 'Pet', 'Infantil'] as const

const P = (id: string, name: string, category: string, shop: string, price: number, rating: number, sales: number, weekVsMonth: number, description: string, highlights: string[]): Product =>
  ({ id, name, category, shop, price, rating, sales, revenue: Math.round(sales * price), weekVsMonth, description, highlights })

export const demoProducts: Product[] = [
  P('d01', 'Pasta de dente clareadora ultravioleta', 'Beleza', 'Loja Sorriso', 19.63, 4.4, 102000, -29, 'Creme dental roxo que neutraliza o tom amarelado na hora da escovação.', ['Efeito visível na primeira escovação', 'Sabor menta', 'Tubo de 90 g']),
  P('d02', 'Lençol casal com 2 fronhas', 'Casa', 'Casa & Conforto', 18.25, 4.7, 95200, 12, 'Jogo de lençol em microfibra macia com elástico em toda a volta.', ['Não amassa', 'Elástico que não solta', 'Vários tamanhos e cores']),
  P('d03', 'Reparador de pontas com silicone', 'Beleza', 'Hair Pro', 10.44, 4.5, 83500, 33, 'Finalizador que sela as pontas, dá brilho e controla o frizz.', ['Textura leve', 'Protege do sol', 'Para todos os tipos de cabelo']),
  P('d04', 'Kit 3 bermudas dry fit masculinas', 'Moda', 'Fit Wear', 13.0, 4.3, 76900, 4, 'Bermudas leves de poliamida com elastano, secam rápido.', ['Kit com 3', 'Bolsos laterais', 'Do P ao GG']),
  P('d05', 'Suporte adesivo para papel higiênico', 'Casa', 'Útil Casa', 9.9, 4.6, 61000, 58, 'Suporte com prateleira para celular que cola no azulejo, sem furar.', ['Sem furar a parede', 'Aguenta umidade', 'Prateleira para celular']),
  P('d06', 'Jogo de panelas cerâmica 21 peças', 'Cozinha', 'Cozinha Total', 493.9, 4.8, 7000, -6, 'Jogo antiaderente de cerâmica com tampas de vidro e utensílios.', ['Nada gruda', 'Serve para indução', '21 peças']),
  P('d07', 'Jaqueta puffer feminina forrada', 'Moda', 'Estilo BR', 153.98, 4.5, 19900, 21, 'Jaqueta acolchoada, leve e quente, com capuz.', ['Muito leve', 'Forro térmico', 'Capuz removível']),
  P('d08', 'Película anti-espião vidro temperado (kit 2)', 'Eletrônicos', 'Tech Shield', 12.5, 4.2, 48000, 9, 'Película que escurece a tela para quem olha de lado.', ['Privacidade na tela', 'Kit com 2', 'Vidro 9H']),
  P('d09', 'Mini processador elétrico recarregável', 'Cozinha', 'Cozinha Total', 39.9, 4.6, 44000, 41, 'Tritura alho, cebola e temperos em segundos, carrega por USB.', ['Sem fio', 'Lâminas em inox', 'Lava fácil']),
  P('d10', 'Escova secadora 3 em 1', 'Beleza', 'Hair Pro', 89.9, 4.5, 38500, 17, 'Seca, alisa e modela ao mesmo tempo.', ['Íons negativos', '3 temperaturas', 'Bivolt']),
  P('d11', 'Garrafa térmica 1 litro com alça', 'Casa', 'Útil Casa', 34.9, 4.7, 36000, 6, 'Mantém gelado por 24 h e quente por 12 h.', ['Aço inox', 'Não vaza', 'Alça de silicone']),
  P('d12', 'Fone bluetooth com estojo de carga', 'Eletrônicos', 'Tech Shield', 49.9, 4.1, 52000, -3, 'Fone sem fio com microfone e estojo que recarrega.', ['Até 5 h de bateria', 'Toque para atender', 'Leve']),
  P('d13', 'Organizador de geladeira (kit 6)', 'Casa', 'Útil Casa', 29.9, 4.6, 27000, 64, 'Caixas transparentes que empilham e organizam a geladeira.', ['Transparente', 'Empilhável', 'Kit com 6']),
  P('d14', 'Sérum vitamina C facial', 'Beleza', 'Pele Viva', 24.9, 4.4, 41000, 25, 'Sérum leve que uniformiza o tom e dá viço à pele.', ['Textura que absorve rápido', 'Para uso diário', '30 ml']),
  P('d15', 'Tênis casual feminino plataforma', 'Moda', 'Estilo BR', 79.9, 4.3, 22000, 11, 'Tênis leve com solado alto e confortável.', ['Solado antiderrapante', 'Palmilha macia', 'Do 34 ao 39']),
  P('d16', 'Escova removedora de pelos para pets', 'Pet', 'Pet Feliz', 19.9, 4.7, 31000, 37, 'Escova que remove pelos de sofás, roupas e camas, sem refil.', ['Reutilizável', 'Sem refil', 'Funciona em tecido']),
  P('d17', 'Massageador cervical elétrico', 'Saúde', 'Bem Estar', 69.9, 4.4, 18000, 29, 'Massageador de pescoço com aquecimento e vários modos.', ['Aquecimento', 'Recarregável', 'Leve e portátil']),
  P('d18', 'Kit massinha de modelar 24 cores', 'Infantil', 'Brinca Mais', 29.9, 4.6, 15000, 14, 'Massinha atóxica com moldes e ferramentas.', ['Atóxica', '24 cores', 'Com moldes']),
  P('d19', 'Air fryer 4 litros', 'Cozinha', 'Cozinha Total', 299.9, 4.7, 12500, 8, 'Fritadeira sem óleo com cesto antiaderente.', ['4 litros', 'Timer até 60 min', 'Cesto lava fácil']),
  P('d20', 'Luminária LED com sensor de presença', 'Casa', 'Útil Casa', 22.9, 4.5, 29000, 46, 'Luz recarregável que acende sozinha quando você passa.', ['Sem fio', 'Ímã para fixar', 'Recarrega por USB']),
  P('d21', 'Smartwatch esportivo', 'Eletrônicos', 'Tech Shield', 129.9, 4.2, 16000, 19, 'Relógio com notificações, passos e batimentos.', ['Mostra notificações', 'Bateria de vários dias', 'Resistente a respingos']),
  P('d22', 'Body modelador feminino', 'Moda', 'Estilo BR', 39.9, 4.3, 24000, 22, 'Body que modela a cintura e não marca na roupa.', ['Não marca', 'Tecido respirável', 'Do P ao GG']),
  P('d23', 'Comedouro lento para cachorro', 'Pet', 'Pet Feliz', 24.9, 4.6, 13000, 31, 'Pote com relevos que faz o pet comer mais devagar.', ['Evita engasgo', 'Antiderrapante', 'Lava fácil']),
  P('d24', 'Escova de dente infantil em U', 'Infantil', 'Brinca Mais', 17.9, 4.1, 21000, 12, 'Escova em formato de U que facilita a escovação das crianças.', ['Cerdas macias', 'Para 2 a 6 anos', 'Divertida']),
]

export function filterProducts(list: Product[], q = '', categoria = '', ordem: 'vendas' | 'decolando' = 'vendas') {
  const s = q.trim().toLowerCase()
  return list
    .filter(p => (!s || p.name.toLowerCase().includes(s) || p.id === s) && (!categoria || p.category === categoria))
    .sort((a, b) => ordem === 'vendas' ? b.sales - a.sales : b.weekVsMonth - a.weekVsMonth)
}
