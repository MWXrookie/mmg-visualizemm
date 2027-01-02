import React, { useEffect, useMemo, useRef } from 'react'
import { RadarChart } from './CompetencyRadar.jsx'
import { computeCompetencyRadar } from './competencyRadar.js'

function fmtParam(value) {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) > 0 && Math.abs(value) < 0.2) return String(Math.round(value * 1000) / 1000)
  return String(Math.round(value * 100) / 100)
}

// A4 成长档案正文：屏幕预览与 @media print 打印稿共用同一份排版，保证所见即所打印。
export function GrowthArchiveSheet({ summary, meta, snapshot, demoActive, idPrefix = 'spr-print' }) {
  const radar = useMemo(() => computeCompetencyRadar(snapshot), [snapshot])
  const startedRows = summary.caseRows.filter((row) => row.started)
  const revisionRows = startedRows.flatMap((row) =>
    (Array.isArray(row.draft?.revisions) ? row.draft.revisions : []).map((rev, idx) => ({
      key: row.id + '-' + idx,
      caseTitle: row.levelLabel + ' · ' + row.title,
      index: idx + 1,
      note: typeof rev?.note === 'string' && rev.note.trim() ? rev.note.trim() : '（未填写修订说明）',
    }))
  )

  return (
    <div className="spr-a4-content" data-testid={idPrefix + '-sheet'}>
      <header className="spr-a4-header">
        <span className="spr-a4-kicker">MMG 中学数学建模 · 个人成长档案{demoActive ? ' · 示例档案' : ''}</span>
        <h1>学期建模成长档案</h1>
        <div className="spr-a4-meta">
          <span>姓名：{meta.studentName || '________________'}</span>
          <span>班级：{meta.className || '________________'}</span>
          <span>学期：{meta.semester || '________________'}</span>
          <span>整理日期：{new Date().toLocaleDateString('zh-CN')}</span>
        </div>
      </header>

      <section className="spr-a4-stats" aria-label="学习记录概览">
        <div className="spr-a4-stat">
          <small>知识卡足迹</small>
          <strong>{summary.cardsViewedCount} / {summary.totalCards} 张</strong>
        </div>
        <div className="spr-a4-stat">
          <small>课堂案例进展</small>
          <strong>{summary.casesWithProgressCount} / {summary.totalCases} 个</strong>
        </div>
        <div className="spr-a4-stat">
          <small>已保存修订</small>
          <strong>{summary.totalRevisionsCount} 条</strong>
        </div>
        <div className="spr-a4-stat">
          <small>探索工坊数据</small>
          <strong>{summary.explorerStatus.started ? summary.explorerStatus.rowCount + ' 行' : '未开始'}</strong>
        </div>
      </section>

      <h2 className="spr-a4-title">一、6 维建模记录覆盖度</h2>
      <div className="spr-a4-radar-row">
        <RadarChart radar={radar} variant="print" idPrefix={idPrefix + '-radar'} />
        <table className="spr-a4-table">
          <thead>
            <tr>
              <th>维度</th>
              <th className="num">覆盖度</th>
              <th className="num">贡献项</th>
            </tr>
          </thead>
          <tbody>
            {radar.axes.map((axis) => (
              <tr key={axis.id} data-axis={axis.id}>
                <td>
                  <strong>{axis.label}</strong>
                  <br />
                  <small>{axis.basis}</small>
                </td>
                <td className="num">{axis.score}%</td>
                <td className="num">{axis.contributedCount} / {axis.itemCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="spr-a4-title">二、知识卡足迹</h2>
      <p>
        {summary.cardItems.length > 0
          ? summary.cardItems
              .map((c) => '[' + c.levelLabel + '] ' + c.title + (c.isFavorite ? '（已收藏）' : '') + (c.isLastViewed ? '（上次阅读）' : ''))
              .join('；')
          : '（尚未记录收藏或阅读的知识卡）'}
      </p>

      <h2 className="spr-a4-title">三、课堂案例建模轨迹</h2>
      {startedRows.length === 0 ? (
        <p>（尚未保存课堂案例建模记录）</p>
      ) : (
        startedRows.map((row) => {
          const d = row.draft
          const paramsStr = row.controls
            .map((c) => c.label + '：' + fmtParam(d.params?.[c.id]) + (c.unit ? ' ' + c.unit : ''))
            .join(' ｜ ')
          return (
            <section key={row.id} className="spr-a4-case">
              <h3>
                {row.levelLabel} · {row.title}（已填 {row.stepsFilled} / 5 个环节，修订 {row.revisionCount} 条）
              </h3>
              <p><strong>当前参数：</strong>{paramsStr}</p>
              {d.problem?.trim() && <p><strong>要回答的问题：</strong>{d.problem.trim()}</p>}
              {d.model?.trim() && <p><strong>所选模型：</strong>{d.model.trim()}</p>}
              <p><strong>模型假设：</strong>{d.assumptions?.trim() || '（未填写）'}</p>
              {d.evidence?.trim() && <p><strong>检验依据：</strong>{d.evidence.trim()}</p>}
              <p><strong>结论与反思：</strong>{d.conclusion?.trim() || '（未填写）'}</p>
            </section>
          )
        })
      )}

      <h2 className="spr-a4-title">四、修订记录</h2>
      {revisionRows.length === 0 ? (
        <p>（尚未保存修订版本）</p>
      ) : (
        <table className="spr-a4-table">
          <thead>
            <tr>
              <th>案例</th>
              <th className="num">版本</th>
              <th>修订说明</th>
            </tr>
          </thead>
          <tbody>
            {revisionRows.map((rev) => (
              <tr key={rev.key}>
                <td>{rev.caseTitle}</td>
                <td className="num">第 {rev.index} 版</td>
                <td>{rev.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className="spr-a4-title">五、小数据探索工坊记录</h2>
      {summary.explorerStatus.started ? (
        <section className="spr-a4-case">
          <h3>
            数据表：{summary.explorerStatus.datasetTitle}（共 {summary.explorerStatus.rowCount} 行，其中 {summary.explorerStatus.holdoutCount} 行留作检验）
          </h3>
          <p><strong>观察与判断记录：</strong>{summary.explorerStatus.studentNote?.trim() || '（尚未填写）'}</p>
        </section>
      ) : (
        <p>（尚未保存小数据探索工坊记录）</p>
      )}

      <p className="spr-a4-note">
        说明：6 维覆盖度由本机保存的学习记录逐项累加得到，只反映留下了哪些记录，不代表能力高低，也不用于排名或评分。全部记录仅存于本机浏览器。
      </p>
    </div>
  )
}

export function GrowthArchivePreview({ summary, meta, snapshot, demoActive, onClose, onPrint }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  return (
    <div className="spr-a4-overlay" role="dialog" aria-modal="true" aria-labelledby="spr-a4-title" data-testid="spr-a4-preview">
      <div className="spr-a4-toolbar">
        <div>
          <h2 id="spr-a4-title">A4 成长档案预览</h2>
          <p>以下为 A4 纸张排版预览；点击「打印 / 另存为 PDF」即可打印或导出。</p>
        </div>
        <div className="spr-a4-toolbar-actions">
          <button type="button" className="spr-a4-btn is-primary" data-testid="spr-a4-print" onClick={onPrint}>
            打印 / 另存为 PDF
          </button>
          <button type="button" className="spr-a4-btn" data-testid="spr-a4-close" onClick={onClose} ref={closeRef}>
            关闭预览
          </button>
        </div>
      </div>
      <div className="spr-a4-scroll">
        <article className="spr-a4-paper" aria-label="A4 成长档案纸张">
          <GrowthArchiveSheet summary={summary} meta={meta} snapshot={snapshot} demoActive={demoActive} idPrefix="spr-preview" />
        </article>
      </div>
    </div>
  )
}
