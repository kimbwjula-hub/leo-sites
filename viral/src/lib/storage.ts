import { get, set, del } from 'idb-keyval'
import type { Project, Take } from './types'

const KEY = 'projects:v1'
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export async function listProjects(): Promise<Project[]> {
  return ((await get(KEY)) as Project[] | undefined) ?? []
}
export async function getProject(id: string) {
  return (await listProjects()).find(p => p.id === id)
}
export async function saveProject(p: Project) {
  const all = await listProjects()
  const i = all.findIndex(x => x.id === p.id)
  if (i >= 0) all[i] = p; else all.unshift(p)
  await set(KEY, all)
}
export async function deleteProject(id: string) {
  const p = await getProject(id)
  if (p) await Promise.all(p.takes.map(t => del('blob:' + t.id)))
  await set(KEY, (await listProjects()).filter(x => x.id !== id))
}
export async function putTakeBlob(take: Take, blob: Blob) { await set('blob:' + take.id, blob) }
export async function getTakeBlob(takeId: string) { return (await get('blob:' + takeId)) as Blob | undefined }
export async function deleteTake(take: Take) { await del('blob:' + take.id) }
