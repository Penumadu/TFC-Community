'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import type { ChatScope } from '@/lib/chat/search-engine'

interface ChatContextValue {
  isOpen: boolean
  pendingPrompt: string | null
  pendingScope: ChatScope | null
  openChat: (initialPrompt?: string, scope?: ChatScope) => void
  closeChat: () => void
  toggleChat: () => void
  consumePendingPrompt: () => void
}

const ChatContext = createContext<ChatContextValue>({
  isOpen: false,
  pendingPrompt: null,
  pendingScope: null,
  openChat: () => {},
  closeChat: () => {},
  toggleChat: () => {},
  consumePendingPrompt: () => {},
})

export function ChatProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)
  const [pendingScope, setPendingScope] = useState<ChatScope | null>(null)

  const openChat = useCallback((initialPrompt?: string, scope?: ChatScope) => {
    if (initialPrompt && initialPrompt.trim()) {
      setPendingPrompt(initialPrompt.trim())
    }
    if (scope) {
      setPendingScope(scope)
    }
    setIsOpen(true)
  }, [])

  const closeChat = useCallback(() => setIsOpen(false), [])
  const toggleChat = useCallback(() => setIsOpen((v) => !v), [])
  const consumePendingPrompt = useCallback(() => {
    setPendingPrompt(null)
    setPendingScope(null)
  }, [])

  return (
    <ChatContext.Provider
      value={{
        isOpen,
        pendingPrompt,
        pendingScope,
        openChat,
        closeChat,
        toggleChat,
        consumePendingPrompt,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  return useContext(ChatContext)
}
