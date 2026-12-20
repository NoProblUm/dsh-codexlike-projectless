import type { LocaleDictOf } from '@deepseek-ai/dsh-client-ui-slots'

export const PROJECTLESS_LOCALE_NS = 'dsh-codexlike-projectless'

export const zh = {
  'picker.search': '搜索工作区',
  'picker.empty': '没有匹配的工作区',
  'transfer.title': '目标已有草稿',
  'transfer.warning': '替换会清除目标草稿的正文和附件。',
  'transfer.cancel': '取消',
  'transfer.replace': '替换并切换',
  'picker.projectless': '无项目',
  'transfer.failed': '切换失败。请检查目标项目的模型、权限和附件状态。',
  'progress.failed': '首发失败，草稿已保留。',
  'progress.attachment': '附件分析',
  'progress.model': '请先选择可用模型，草稿已保留。',
  'progress.busy': '首次发送仍在处理或结果尚未确认，请勿重复发送。',
  'progress.unknown': '发送结果尚未确认。可打开会话查看当前状态。',
  'progress.commit': '重试确认目录归属',
  'progress.view': '查看会话',
  'progress.retry': '重试清理',
  'progress.cleanup': '等待清理首发资源…',
  'progress.pending': '正在确认首条消息是否已接收…',
  'progress.send': '正在确认发送…',
  'progress.upload': '正在上传附件…',
  'progress.create': '正在准备会话…',
  'progress.title': '正在生成主题…',
  'entry.new': '切换至无项目',
  'settings.title': '无项目会话',
  'settings.root': '工作区根目录',
  'settings.browse': '浏览…',
  'settings.save': '保存',
  'settings.active': '当前生效路径',
  'settings.saved': '已保存，之后首次发送的新会话使用此路径。',
  'picker.addWorkspace': '添加工作区…',
  'modal.createFailed': '无法创建无工作区会话',
  'modal.close': '知道了',
} as const

export type ProjectlessLocaleKey = keyof typeof zh

export const en: Record<ProjectlessLocaleKey, string> = {
  'picker.search': 'Search workspaces',
  'picker.empty': 'No matching workspace',
  'transfer.title': 'Replace existing draft?',
  'transfer.warning': 'This clears the text and attachments in the destination draft.',
  'transfer.cancel': 'Cancel',
  'transfer.replace': 'Replace and switch',
  'picker.projectless': 'No project',
  'transfer.failed': 'Could not switch. Check the destination model, permissions and attachments.',
  'progress.failed': 'Could not send. Your draft is still here.',
  'progress.attachment': 'Review attachments',
  'progress.model': 'Select an available model. Your draft is still here.',
  'progress.busy': 'The first send is still pending. Please wait for confirmation.',
  'progress.unknown': 'Delivery unconfirmed. Open the session to check its status.',
  'progress.commit': 'Retry directory confirmation',
  'progress.view': 'View session',
  'progress.retry': 'Retry cleanup',
  'progress.cleanup': 'Cleanup pending…',
  'progress.pending': 'Checking if the message was received…',
  'progress.send': 'Confirming delivery…',
  'progress.upload': 'Uploading attachments…',
  'progress.create': 'Preparing the session…',
  'progress.title': 'Generating a title…',
  'entry.new': 'Switch to no project',
  'settings.title': 'Projectless sessions',
  'settings.root': 'Workspace root directory',
  'settings.browse': 'Browse…',
  'settings.save': 'Save',
  'settings.active': 'Active directory',
  'settings.saved': 'Saved. New sessions use this directory on first send.',
  'picker.addWorkspace': 'Add workspace…',
  'modal.createFailed': 'Could not create session without workspace',
  'modal.close': 'Got it',
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Projectless-session picker and error copy. */
    'dsh-codexlike-projectless': ProjectlessLocaleKey
  }
}

/** Typed bilingual dictionaries consumed by the DSH locale runtime. */
export const projectlessLocales: Record<'zh' | 'en', LocaleDictOf<typeof PROJECTLESS_LOCALE_NS>> = {
  zh,
  en,
}
