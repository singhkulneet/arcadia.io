// Enough of GitHub's REST API to test sync: repo info, trees, blobs, and contents writes guarded by sha.
import { createHash } from 'node:crypto'

export class FakeGitHub {
  constructor({ isPrivate = true } = {}) { this.files = new Map(); this.blobs = new Map(); this.commits = []; this.requests = []; this.isPrivate = isPrivate; this.offline = false; this.token = 'github_pat_test_0123456789abcdef' }

  handle(method, url, headers, body) {
    this.requests.push(url + ' ' + (body ? body + Buffer.from(JSON.parse(body).content || '', 'base64') : ''))
    const { pathname } = new URL(url)
    const reply = (status, json) => ({ status, body: typeof json === 'string' ? json : JSON.stringify(json) })
    if ((headers.authorization || headers.Authorization) !== `Bearer ${this.token}`) return reply(401, {})
    const path = pathname.replace('/repos/me/arcadia-saves', '')
    if (path === pathname) return reply(404, {})
    if (path === '') return reply(200, { private: this.isPrivate, has_pages: !!this.hasPages, default_branch: 'main', permissions: { push: true } })
    if (path.startsWith('/git/trees/')) return this.files.size ? reply(200, { tree: [...this.files].map(([p, sha]) => ({ path: p, sha, type: 'blob' })) }) : reply(409, { message: 'Git Repository is empty.' })
    if (path.startsWith('/git/blobs/')) return reply(200, this.blobs.get(path.slice(11)))
    if (path.startsWith('/contents/') && method === 'PUT') {
      const p = path.slice(10), b = JSON.parse(body)
      if (this.files.get(p) !== b.sha) return reply(b.sha ? 409 : 422, {})
      const text = Buffer.from(b.content, 'base64').toString('utf8'), sha = createHash('sha1').update(text + this.commits.length).digest('hex')
      this.files.set(p, sha); this.blobs.set(sha, text); this.commits.push(b.message)
      return reply(200, { content: { sha } })
    }
    return reply(404, {})
  }
  read(p) { return JSON.parse(this.blobs.get(this.files.get(p))) }
}
