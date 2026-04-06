// src/pages/ChatPage.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import { getConversation, getMessages, addMessage, updateConversation } from '../lib/db'
import { streamChat, GUIDE_PERSONAS } from '../lib/openrouter'
import styles from './ChatPage.module.css'

export default function ChatPage() {
  const { settings, activeConversationId, goHome, setView } = useApp()
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [error, setError] = useState(null)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const abortRef = useRef(null)

  // Load conversation + messages
  useEffect(() => {
    if (!activeConversationId) return
    async function load() {
      const conv = await getConversation(activeConversationId)
      setConversation(conv)
      const msgs = await getMessages(activeConversationId)
      setMessages(msgs)

      // First-time greeting
      if (msgs.length === 0) {
        await sendGreeting(conv)
      }
    }
    load()
  }, [activeConversationId])

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingText])

  async function sendGreeting(conv) {
    const persona = GUIDE_PERSONAS[conv.guidePersona] ?? GUIDE_PERSONAS.scholar
    const greetingPrompt = `旅行名称：「${conv.title}」。请用你的人格风格发出欢迎问候，简短热情，并问用户现在在哪里或想从哪里开始聊起。不超过80字。`

    setIsStreaming(true)
    setStreamingText('')
    setError(null)

    let fullText = ''
    try {
      fullText = await streamChat({
        apiKey: settings.openrouterKey,
        model: settings.model,
        systemPrompt: persona.systemPrompt,
        messages: [{ role: 'user', content: greetingPrompt }],
        onChunk: (delta) => {
          fullText += delta
          setStreamingText(t => t + delta)
        },
      })
      const saved = await addMessage({ conversationId: conv.id, role: 'assistant', content: fullText })
      setMessages([saved])
    } catch (e) {
      setError(e.message)
    } finally {
      setIsStreaming(false)
      setStreamingText('')
    }
  }

  async function handleSend() {
    const text = input.trim()
    if (!text || isStreaming) return
    setInput('')
    setError(null)

    // Save user message
    const userMsg = await addMessage({ conversationId: activeConversationId, role: 'user', content: text })
    const allMessages = [...messages, userMsg]
    setMessages(allMessages)

    // Stream assistant reply
    setIsStreaming(true)
    setStreamingText('')

    const persona = GUIDE_PERSONAS[conversation?.guidePersona] ?? GUIDE_PERSONAS.scholar
    abortRef.current = new AbortController()

    let fullText = ''
    try {
      fullText = await streamChat({
        apiKey: settings.openrouterKey,
        model: settings.model,
        systemPrompt: persona.systemPrompt,
        messages: allMessages.map(m => ({ role: m.role, content: m.content })),
        onChunk: (delta) => {
          fullText += delta
          setStreamingText(t => t + delta)
        },
        signal: abortRef.current.signal,
      })

      const assistantMsg = await addMessage({
        conversationId: activeConversationId,
        role: 'assistant',
        content: fullText,
      })
      setMessages(prev => [...prev, assistantMsg])
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message)
    } finally {
      setIsStreaming(false)
      setStreamingText('')
      abortRef.current = null
      inputRef.current?.focus()
    }
  }

  function handleStop() {
    abortRef.current?.abort()
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }

  const personaLabel = conversation ? (GUIDE_PERSONAS[conversation.guidePersona]?.label ?? '导游') : '导游'

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <button className={styles.backBtn} onClick={goHome} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </button>
        <div className={styles.headerCenter}>
          <div className={styles.headerTitle}>{conversation?.title ?? '旅行中...'}</div>
          <div className={styles.headerSub}>{personaLabel}</div>
        </div>
        <button className={styles.menuBtn} aria-label="更多">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>
          </svg>
        </button>
      </header>

      {/* Messages */}
      <div className={styles.messages}>
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`${styles.bubble} ${msg.role === 'user' ? styles.bubbleUser : styles.bubbleAI}`}
          >
            {msg.role === 'assistant' && (
              <div className={styles.aiAvatar}>{personaLabel.slice(0, 2)}</div>
            )}
            <div className={styles.bubbleInner}>
              <div className={styles.bubbleText}>{msg.content}</div>
              <div className={styles.bubbleTime}>{formatTime(msg.timestamp)}</div>
            </div>
          </div>
        ))}

        {/* Streaming bubble */}
        {isStreaming && (
          <div className={`${styles.bubble} ${styles.bubbleAI}`}>
            <div className={styles.aiAvatar}>{personaLabel.slice(0, 2)}</div>
            <div className={styles.bubbleInner}>
              <div className={styles.bubbleText}>
                {streamingText || <span className={styles.typing}><span/><span/><span/></span>}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className={styles.errorBanner}>
            <span>⚠️ {error}</span>
            <button className={styles.errorDismiss} onClick={() => setError(null)}>✕</button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className={styles.inputBar}>
        <textarea
          ref={inputRef}
          className={styles.textarea}
          placeholder="和导游聊聊你的旅行…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          disabled={isStreaming}
        />
        {isStreaming ? (
          <button className={`${styles.sendBtn} ${styles.stopBtn}`} onClick={handleStop} aria-label="停止">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2"/>
            </svg>
          </button>
        ) : (
          <button
            className={styles.sendBtn}
            onClick={handleSend}
            disabled={!input.trim()}
            aria-label="发送"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
