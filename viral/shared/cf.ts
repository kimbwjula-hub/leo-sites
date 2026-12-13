// Cloudflare Pages: copia as variáveis do ambiente para process.env (o código das rotas lê process.env).
export function useEnv(env: Record<string, unknown>) {
  const g = globalThis as unknown as { process?: { env: Record<string, string> } }
  g.process ??= { env: {} }
  g.process.env ??= {}
  for (const [k, v] of Object.entries(env)) if (typeof v === 'string') g.process.env[k] = v
}
