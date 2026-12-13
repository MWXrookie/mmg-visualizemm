import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Both node:test and Playwright pass their worker variables to child processes.
export const isTestServer = process.env.MMG_TEST_SERVER === '1' ||
  Boolean(process.env.NODE_TEST_CONTEXT) || process.env.TEST_WORKER_INDEX !== undefined

export function workspaceDirectory() {
  const configured = process.env.MMG_DATA_DIR
  const normal = path.resolve(import.meta.dirname, '..', 'data')
  if (!isTestServer) return configured ? path.resolve(configured) : normal

  // Fail before opening SQLite, including when a junction redirects a temp folder.
  const dir = configured && fs.existsSync(configured) && fs.realpathSync(configured)
  if (!dir || path.dirname(dir) !== fs.realpathSync(os.tmpdir()) ||
      !path.basename(dir).startsWith('mmg-') ||
      (fs.existsSync(normal) && dir === fs.realpathSync(normal))) {
    throw new Error('测试服务必须使用独立的 mmg- 临时目录，请检查 MMG_DATA_DIR')
  }
  const file = path.join(dir, 'mmg.db')
  if (fs.existsSync(file) && (fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).nlink > 1)) {
    throw new Error('测试数据库不能链接到其他文件')
  }
  return dir
}
