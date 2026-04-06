// src/pages/HomePage.jsx
import { useState, useEffect, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import { listConversations, createConversation, deleteConversation } from '../lib/db'
import { GUIDE_PERSONAS } from '../lib/openrouter'
import styles from './HomePage.module.css'

export default function HomePage() {
  const { settings, openConversation, setView } = useApp()
  const [conversations, setConversations] = useState([])
  const [showNewModal, setShowNewModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newPersona, setNewPersona] = useState(settings.guidePersona)

  const load = useCallback(async () => {
    const list = await listConversations()
    setConversations(list)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleCreate() {
    const title = newTitle.trim() || '新旅行'
    const conv = await createConversation({ title, guidePersona: newPersona })
    setShowNewModal(false)
    setNewTitle('')
    openConversation(conv.id)
  }

  async function handleDelete(e, id) {
    e.stopPropagation()
    if (!confirm('删除这段旅行记录？此操作不可恢复。')) return
    await deleteConversation(id)
    load()
  }

  function formatDate(ts) {
    const d = new Date(ts)
    const now = new Date()
    const diffDays = Math.floor((now - d) / 86400000)
    if (diffDays === 0) return '今天 ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    if (diffDays === 1) return '昨天'
    if (diffDays < 7) return `${diffDays} 天前`
    return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  const hasKey = !!settings.openrouterKey

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.logo}>✈️</span>
          <h1 className={styles.appName}>旅行助手</h1>
        </div>
        <button className={styles.settingsBtn} onClick={() => setView('settings')} aria-label="设置">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>
          </svg>
        </button>
      </header>

      {/* API Key banner */}
      {!hasKey && (
        <div className={styles.banner} onClick={() => setView('settings')}>
          <span>⚠️ 请先设置 OpenRouter API Key 才能开始对话</span>
          <span className={styles.bannerArrow}>→</span>
        </div>
      )}

      <div className={styles.body}>
        {/* New trip button */}
        <button
          className={styles.newBtn}
          onClick={() => { setShowNewModal(true); setNewPersona(settings.guidePersona) }}
        >
          <span className={styles.newBtnIcon}>+</span>
          <span>开启新旅行</span>
        </button>

        {/* Conversation list */}
        {conversations.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>🗺️</span>
            <p>还没有旅行记录</p>
            <p className={styles.emptyHint}>点击上方按钮，开始你的第一段旅程</p>
          </div>
        ) : (
          <div className={styles.list}>
            <h2 className={styles.listTitle}>我的旅行</h2>
            {conversations.map(conv => (
              <div
                key={conv.id}
                className={styles.card}
                onClick={() => openConversation(conv.id)}
              >
                <div className={styles.cardIcon}>
                  {GUIDE_PERSONAS[conv.guidePersona]?.label.slice(0, 2) ?? '✈️'}
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardTitle}>{conv.title}</div>
                  <div className={styles.cardMeta}>
                    {GUIDE_PERSONAS[conv.guidePersona]?.label ?? '导游'} · {formatDate(conv.updatedAt)}
                  </div>
                </div>
                <button
                  className={styles.deleteBtn}
                  onClick={e => handleDelete(e, conv.id)}
                  aria-label="删除"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New trip modal */}
      {showNewModal && (
        <div className={styles.overlay} onClick={() => setShowNewModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>开启新旅行</h2>

            <label className={styles.modalLabel}>旅行名称</label>
            <input
              className={styles.modalInput}
              type="text"
              placeholder="例如：京都五日游"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              autoFocus
            />

            <label className={styles.modalLabel}>选择导游</label>
            <div className={styles.personaGrid}>
              {Object.entries(GUIDE_PERSONAS).map(([key, p]) => (
                <button
                  key={key}
                  className={`${styles.personaCard} ${newPersona === key ? styles.personaActive : ''}`}
                  onClick={() => setNewPersona(key)}
                >
                  <span className={styles.personaEmoji}>{p.label.slice(0, 2)}</span>
                  <span className={styles.personaName}>{p.label.slice(3)}</span>
                </button>
              ))}
            </div>

            <div className={styles.modalActions}>
              <button className={styles.cancelBtn} onClick={() => setShowNewModal(false)}>取消</button>
              <button className={styles.confirmBtn} onClick={handleCreate}>出发 ✈️</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
