/* Junta, encolhe e embaralha o código. Uso: node constroi.mjs [--teste]
   Fonte em src/, resultado em site/. Com --teste o código sai legível e aceita localhost. */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
const FERR = process.env.NV_FERR || '/home/claude/nv3/ferr', req = createRequire(FERR + '/package.json'), esbuild = req('esbuild'), emb = req('javascript-obfuscator');
const AQUI = path.dirname(new URL(import.meta.url).pathname), teste = process.argv.includes('--teste'), S = n => path.join(AQUI, 'src', n), D = n => path.join(AQUI, 'site', n);
/* saída: [fonte, destino]. Tudo em c/ só é entregue para quem está logado. */
const JS = [['entrada.js', 'entrada.js'], ['app.js', 'c/app.js'], ['painel.js', 'c/painel.js'], ['motor.js', 'c/motor.js'], ['subir.js', 'c/subir.js']], CSS = [['entrada.css', 'entrada.css'], ['app.css', 'c/app.css'], ['painel.css', 'c/painel.css']];
mkdirSync(D('c'), { recursive: true });
const externo = { name: 'externo', setup(b) { b.onResolve({ filter: /^\// }, a => a.kind === 'entry-point' ? null : { path: a.path, external: true }); } };
let total = 0;
for (const [de, para] of JS) {
  const r = await esbuild.build({ entryPoints: [S(de)], bundle: true, format: 'esm', target: ['chrome100', 'safari16'], minify: !teste, charset: 'utf8', legalComments: 'none', write: false, plugins: [externo], define: { TESTE: String(teste) } });
  let c = r.outputFiles[0].text;
  if (!teste && c.length > 50 && !['motor.js', 'subir.js'].includes(de)) c = emb.obfuscate(c, { compact: true, target: 'browser-no-eval', sourceType: 'module', seed: 7, identifierNamesGenerator: 'mangled-shuffled', renameGlobals: false, stringArray: true, stringArrayThreshold: .8, stringArrayEncoding: ['base64'], stringArrayRotate: true, stringArrayShuffle: true, stringArrayWrappersCount: 1, splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, simplify: true, transformObjectKeys: false, unicodeEscapeSequence: false, ignoreImports: true, reservedStrings: ['^/c/', '^/modelos/', '^precision'] }).getObfuscatedCode();
  writeFileSync(D(para), c); total += c.length; console.log(para.padEnd(14), Math.round(c.length / 1024) + ' KB');
}
for (const [de, para] of CSS) { const r = await esbuild.build({ entryPoints: [S(de)], bundle: true, minify: !teste, charset: 'utf8', write: false, external: ['/img/*'], target: ['chrome100', 'safari16'] }); writeFileSync(D(para), r.outputFiles[0].text); console.log(para.padEnd(14), Math.round(r.outputFiles[0].text.length / 1024) + ' KB'); }
