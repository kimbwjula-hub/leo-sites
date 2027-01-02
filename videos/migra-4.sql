-- Atividade: o que cada cliente fez. Traz o que já dava para saber.
CREATE TABLE IF NOT EXISTS eventos (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente INTEGER NOT NULL, tipo TEXT NOT NULL, modelo TEXT NOT NULL DEFAULT '', nome TEXT NOT NULL DEFAULT '', ap TEXT NOT NULL DEFAULT '', criado INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS eventos_cliente ON eventos (cliente, criado);
CREATE INDEX IF NOT EXISTS eventos_criado ON eventos (criado);
INSERT INTO eventos (cliente,tipo,modelo,nome,criado) SELECT cliente,'baixou',modelo,nome,feito FROM criacoes WHERE feito IS NOT NULL;
INSERT INTO eventos (cliente,tipo,criado) SELECT cliente,'pago',criado FROM pagamentos;
