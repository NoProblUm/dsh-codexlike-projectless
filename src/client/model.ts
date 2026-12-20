import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller'

export interface ModelCatalog {
  default: ModelSelection
  routableProviders: string[]
  groups: { id: string, name?: string, models: { id: string, name?: string, reasoning?: { efforts: { id: string, name?: string }[] } }[] }[]
  failures: unknown[]
}

/** A frozen selection must remain an exact route in the current host catalog. */
export function requireCatalogSelection(catalog: ModelCatalog, selection: ModelSelection): void {
  if (!selection) throw new Error('请先选择可用模型')
  const model = catalog.groups.find(group => group.id === selection.provider)?.models.find(model => model.id === selection.model)
  if (!catalog.routableProviders.includes(selection.provider) || model === undefined) throw new Error('所选模型目录不可用，请恢复连接或重新选择模型。')
  if (selection.reasoningEffort !== undefined && !model.reasoning?.efforts.some(effort => effort.id === selection.reasoningEffort)) throw new Error('所选模型不支持当前推理强度，请重新选择。')
}

// rc.4 advertises a default even on a fresh profile with no routable provider.
export function draftSelection(catalog?: ModelCatalog, selected?: ModelSelection | null) {
  if (selected) {
    if (!catalog) throw new Error('无法确认已选模型')
    requireCatalogSelection(catalog, selected)
    return selected
  }
  if (!catalog) return
  try {
    requireCatalogSelection(catalog, catalog.default)
    return catalog.default
  } catch { return undefined }
}
