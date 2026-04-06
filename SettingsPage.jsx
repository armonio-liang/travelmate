// src/pages/SettingsPage.jsx
import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { AVAILABLE_MODELS, GUIDE_PERSONAS } from '../lib/openrouter'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  const { settings, updateSettings, goHome } = useApp()
  const [keyVisible, setKeyVisible] = useState(false)
  const [saved, setSaved] = useState(false)
  const [localKey, setLocalKey] = useState(settings.openrouterKey)

  function handleSave() {
    updateSettings({
      openrouterKey: localKey.trim(),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button className={styles.back} onClick={goHome} aria-label="返回">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </button>
        <h1 className={styles.title}>设置</h1>
      </header>

      <div className={styles.body}>

        {/* API Key */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>OpenRouter API Key</h2>
          <p className={styles.sectionDesc}>Key 仅保存在本设备，不会上传至任何服务器。</p>
          <div className={styles.keyRow}>
            <input
              className={styles.input}
              type={keyVisible ? 'text' : 'password'}
              placeholder="sk-or-..."
              value={localKey}
              onChange={e => setLocalKey(e.target.value)}
              autoComplete="off"
            />
            <button
              className={styles.iconBtn}
              onClick={() => setKeyVisible(v => !v)}
              aria-label={keyVisible ? '隐藏' : '显示'}
            >
              {keyVisible
                ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </div>
          <a className={styles.link} href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
            → 前往 OpenRouter 获取 Key
          </a>
        </section>

        {/* Model selection */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>AI 模型</h2>
          <div className={styles.radioGroup}>
            {AVAILABLE_MODELS.map(m => (
              <label key={m.id} className={styles.radioLabel}>
                <input
                  type="radio"
                  name="model"
                  value={m.id}
                  checked={settings.model === m.id}
                  onChange={() => updateSettings({ model: m.id })}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Guide persona */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>默认导游人格</h2>
          <p className={styles.sectionDesc}>开启新旅行时的默认选择，也可在旅行中更换。</p>
          <div className={styles.personaGrid}>
            {Object.entries(GUIDE_PERSONAS).map(([key, p]) => (
              <button
                key={key}
                className={`${styles.personaCard} ${settings.guidePersona === key ? styles.personaActive : ''}`}
                onClick={() => updateSettings({ guidePersona: key })}
              >
                <span className={styles.personaLabel}>{p.label}</span>
                <span className={styles.personaDesc}>{p.description}</span>
              </button>
            ))}
          </div>
        </section>

        {/* TTS settings */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>语音播放</h2>
          <label className={styles.label}>音色</label>
          <select
            className={styles.select}
            value={settings.ttsVoice}
            onChange={e => updateSettings({ ttsVoice: e.target.value })}
          >
            <option value="female_1">女声 · 温柔</option>
            <option value="female_2">女声 · 活泼</option>
            <option value="male_1">男声 · 沉稳</option>
          </select>

          <label className={styles.label} style={{ marginTop: 16 }}>语速</label>
          <div className={styles.radioGroup}>
            {[['slow','慢速'],['normal','正常'],['fast','快速']].map(([v, l]) => (
              <label key={v} className={styles.radioLabel}>
                <input
                  type="radio"
                  name="ttsSpeed"
                  value={v}
                  checked={settings.ttsSpeed === v}
                  onChange={() => updateSettings({ ttsSpeed: v })}
                />
                <span>{l}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Data */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>数据管理</h2>
          <p className={styles.sectionDesc}>所有数据仅存储在本设备 IndexedDB 中。清除浏览器缓存或卸载应用后数据将永久丢失，请注意导出备份。</p>
        </section>

        {/* Save button */}
        <button className={`${styles.saveBtn} ${saved ? styles.saveBtnDone : ''}`} onClick={handleSave}>
          {saved ? '✓ 已保存' : '保存 API Key'}
        </button>
      </div>
    </div>
  )
}
