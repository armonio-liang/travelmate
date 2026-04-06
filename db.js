// src/lib/db.js
// IndexedDB abstraction — all persistent data goes through here.
// Schema:
//   conversations  — { id, title, guidePersona, createdAt, updatedAt }
//   messages       — { id, conversationId, role, content, timestamp }
//   photos         — { id, conversationId, dataUrl, description, timestamp }
//   drafts         — { id, conversationId, content, style, updatedAt }

import { openDB } from 'idb'

const DB_NAME = 'travel-blog-pwa'
const DB_VERSION = 1

let _db = null

async function getDB() {
  if (_db) return _db
  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // conversations
      if (!db.objectStoreNames.contains('conversations')) {
        const cs = db.createObjectStore('conversations', { keyPath: 'id' })
        cs.createIndex('createdAt', 'createdAt')
      }
      // messages
      if (!db.objectStoreNames.contains('messages')) {
        const ms = db.createObjectStore('messages', { keyPath: 'id' })
        ms.createIndex('conversationId', 'conversationId')
        ms.createIndex('timestamp', 'timestamp')
      }
      // photos
      if (!db.objectStoreNames.contains('photos')) {
        const ps = db.createObjectStore('photos', { keyPath: 'id' })
        ps.createIndex('conversationId', 'conversationId')
      }
      // drafts
      if (!db.objectStoreNames.contains('drafts')) {
        db.createObjectStore('drafts', { keyPath: 'id' })
      }
    },
  })
  return _db
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

// ── Conversations ─────────────────────────────────────────────────────────────

export async function createConversation({ title = '新旅行', guidePersona = 'scholar' } = {}) {
  const db = await getDB()
  const now = Date.now()
  const record = { id: uid(), title, guidePersona, createdAt: now, updatedAt: now }
  await db.put('conversations', record)
  return record
}

export async function getConversation(id) {
  const db = await getDB()
  return db.get('conversations', id)
}

export async function listConversations() {
  const db = await getDB()
  const all = await db.getAllFromIndex('conversations', 'createdAt')
  return all.reverse() // newest first
}

export async function updateConversation(id, patch) {
  const db = await getDB()
  const existing = await db.get('conversations', id)
  if (!existing) throw new Error(`Conversation ${id} not found`)
  const updated = { ...existing, ...patch, updatedAt: Date.now() }
  await db.put('conversations', updated)
  return updated
}

export async function deleteConversation(id) {
  const db = await getDB()
  // cascade delete messages and photos
  const msgs = await db.getAllFromIndex('messages', 'conversationId', id)
  const photos = await db.getAllFromIndex('photos', 'conversationId', id)
  const tx = db.transaction(['conversations', 'messages', 'photos', 'drafts'], 'readwrite')
  await tx.objectStore('conversations').delete(id)
  for (const m of msgs) await tx.objectStore('messages').delete(m.id)
  for (const p of photos) await tx.objectStore('photos').delete(p.id)
  await tx.objectStore('drafts').delete(id)
  await tx.done
}

// ── Messages ──────────────────────────────────────────────────────────────────

export async function addMessage({ conversationId, role, content }) {
  const db = await getDB()
  const record = { id: uid(), conversationId, role, content, timestamp: Date.now() }
  await db.put('messages', record)
  // bump conversation updatedAt
  await updateConversation(conversationId, {})
  return record
}

export async function getMessages(conversationId) {
  const db = await getDB()
  const msgs = await db.getAllFromIndex('messages', 'conversationId', conversationId)
  return msgs.sort((a, b) => a.timestamp - b.timestamp)
}

export async function deleteMessage(id) {
  const db = await getDB()
  await db.delete('messages', id)
}

// ── Photos ────────────────────────────────────────────────────────────────────

export async function addPhoto({ conversationId, dataUrl, description = '' }) {
  const db = await getDB()
  const record = { id: uid(), conversationId, dataUrl, description, timestamp: Date.now() }
  await db.put('photos', record)
  return record
}

export async function getPhotos(conversationId) {
  const db = await getDB()
  const photos = await db.getAllFromIndex('photos', 'conversationId', conversationId)
  return photos.sort((a, b) => a.timestamp - b.timestamp)
}

export async function updatePhoto(id, patch) {
  const db = await getDB()
  const existing = await db.get('photos', id)
  if (!existing) return
  await db.put('photos', { ...existing, ...patch })
}

export async function deletePhoto(id) {
  const db = await getDB()
  await db.delete('photos', id)
}

// ── Drafts ────────────────────────────────────────────────────────────────────

export async function saveDraft({ conversationId, content, style }) {
  const db = await getDB()
  await db.put('drafts', { id: conversationId, content, style, updatedAt: Date.now() })
}

export async function getDraft(conversationId) {
  const db = await getDB()
  return db.get('drafts', conversationId)
}

// ── Settings (localStorage) ───────────────────────────────────────────────────

const SETTINGS_KEY = 'tbp_settings'

const DEFAULTS = {
  openrouterKey: '',
  model: 'anthropic/claude-3.5-haiku',
  guidePersona: 'scholar',
  ttsVoice: 'female_1',
  ttsSpeed: 'normal',
  language: 'auto',
}

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(patch) {
  const current = getSettings()
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, ...patch }))
}

export function clearSettings() {
  localStorage.removeItem(SETTINGS_KEY)
}
