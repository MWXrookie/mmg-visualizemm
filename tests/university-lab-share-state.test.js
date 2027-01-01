import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  encodeLabShareState,
  decodeLabShareState,
  readLabStateFromHash,
  buildLabShareUrl,
} from '../web/src/university/labShareState.js'

describe('大学实验室 URL 参数可复现分享编解码（labShareState）', () => {
  const defaults = {
    presetId: 'screening',
    prior: 0.01,
    tpr: 0.9,
    fpr: 0.05,
    events: ['+', '+', '+'],
    matrix: [
      [0.7, 0.2, 0.1],
      [0.2, 0.6, 0.2],
      [0.1, 0.3, 0.6],
    ],
    showStatic: false,
    snapshots: [],
    compareId: null,
  }

  it('与默认参数完全一致时返回空编码，不污染 URL', () => {
    assert.equal(encodeLabShareState({ ...defaults }, defaults), '')
    const url = buildLabShareUrl('bayesian', { ...defaults }, defaults, 'http://127.0.0.1:3088/#/university')
    assert.equal(url, 'http://127.0.0.1:3088/#/university/experiments?cardId=bayesian')
  })

  it('标量、布尔、事件数组与 3×3 转移矩阵往返编解码完全一致，且跳过 snapshots 瞬态字段', () => {
    const modified = {
      ...defaults,
      prior: 0.12,
      tpr: 0.95,
      events: ['+', '-', '+'],
      matrix: [
        [0.5, 0.3, 0.2],
        [0.1, 0.7, 0.2],
        [0.2, 0.2, 0.6],
      ],
      showStatic: true,
      snapshots: [{ id: 's1', label: '不应写入 URL' }],
    }
    const encoded = encodeLabShareState(modified, defaults)
    assert.ok(encoded.length > 0 && !/[+/=]/.test(encoded), '应输出 URL 安全的 Base64Url 字符串')

    const decoded = decodeLabShareState(encoded, defaults)
    assert.equal(decoded.prior, 0.12)
    assert.equal(decoded.tpr, 0.95)
    assert.deepEqual(decoded.events, ['+', '-', '+'])
    assert.deepEqual(decoded.matrix, modified.matrix)
    assert.equal(decoded.showStatic, true)
    assert.equal(decoded.snapshots, undefined, '瞬态 snapshots 不得进入编码或解码结果')

    const url = buildLabShareUrl('bayesian', modified, defaults, 'http://127.0.0.1:3088/')
    const hash = url.slice(url.indexOf('#'))
    const fromHash = readLabStateFromHash('bayesian', defaults, hash)
    assert.equal(fromHash.prior, 0.12)
    assert.equal(readLabStateFromHash('ridge', defaults, hash), null, '不同实验室 cardId 不得误读参数')
  })

  it('严格拦截畸形编码、类型不匹配、非有限数值与原型链污染键', () => {
    assert.equal(decodeLabShareState('!!!not-valid-base64!!!', defaults), null)
    const malicious = Buffer.from(
      JSON.stringify({
        __proto__: { polluted: true },
        constructor: 'bad',
        prior: 'not-a-number',
        tpr: null,
        unknownKey: 999,
      }),
      'utf8',
    ).toString('base64url')
    assert.equal(decodeLabShareState(malicious, defaults), null)
    assert.equal(({}).polluted, undefined)
  })
})
