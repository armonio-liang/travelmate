// src/context/AppContext.jsx
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { getSettings, saveSettings } from '../lib/db'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [settings, setSettingsState] = useState(() => getSettings())
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [view, setView] = useState('home') // 'home' | 'chat' | 'settings'

  const updateSettings = useCallback((patch) => {
    saveSettings(patch)
    setSettingsState(prev => ({ ...prev, ...patch }))
  }, [])

  const openConversation = useCallback((id) => {
    setActiveConversationId(id)
    setView('chat')
  }, [])

  const goHome = useCallback(() => {
    setActiveConversationId(null)
    setView('home')
  }, [])

  return (
    <AppContext.Provider value={{
      settings,
      updateSettings,
      activeConversationId,
      openConversation,
      view,
      setView,
      goHome,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
