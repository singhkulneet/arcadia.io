import { h } from './dom.js'

export const version = __VERSION__ // { number, hash, date } of the commit this was built from
/** Newest first: [number, hash, date, what changed]. */
export const changes = __CHANGES__
export const versionText = `Version ${version.number} · ${version.hash} · ${new Date(version.date).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}`
export const historyUrl = __HISTORY__
export const versionLine = () => h('p.version', versionText)
