-- Banco separado, só para os pedaços dos vídeos. Assim os vídeos nunca enchem o banco dos clientes.
CREATE TABLE IF NOT EXISTS partes (modelo TEXT NOT NULL, arq TEXT NOT NULL, n INTEGER NOT NULL, tam INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (modelo, arq, n));
