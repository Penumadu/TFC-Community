'use client'

import { useEffect, useRef, useState, useCallback, Fragment } from 'react'
import Link from 'next/link'
import { clsx } from 'clsx'
import {
  Sparkles,
  X,
  Send,
  Trash2,
  RefreshCw,
  Maximize2,
  Minimize2,
  ArrowUpRight,
  Star,
  Wrench,
  Building2,
  Baby,
  Bus,
  Lightbulb,
  Compass,
  Search,
} from 'lucide-react'
import { useAuth } from '@/lib/auth/AuthContext'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useChat } from '@/components/chat/ChatContext'
import {
  loadSiteDataIndex,
  runLocalSiteSearch,
  type ChatResultCard,
  type ChatScope,
  type SiteDataIndex,
} from '@/lib/chat/search-engine'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  results?: ChatResultCard[]
  suggestions?: string[]
  mode?: 'llm' | 'local'
  timestamp: number
}

const STORAGE_KEY = 'tfc_ai_chat_history_v1'

const SCOPE_OPTIONS: Array<{ value: ChatScope; labelEn: string; labelTe: string }> = [
  { value: 'all', labelEn: 'All', labelTe: 'అన్నీ' },
  { value: 'directory', labelEn: 'Trades', labelTe: 'నిపుణులు' },
  { value: 'venues', labelEn: 'Venues', labelTe: 'వేదికలు' },
  { value: 'childcare', labelEn: 'Childcare', labelTe: 'పిల్లల సంరక్షణ' },
  { value: 'coop', labelEn: 'Co-op', labelTe: 'కో-ఆప్' },
  { value: 'help', labelEn: 'Site Help', labelTe: 'సహాయం' },
]

const STARTER_PROMPTS_EN = [
  'Find Telugu-speaking plumbers in Milton',
  'Home inspectors & mortgage agents',
  'Event venues with vegetarian kitchen',
  'VSC-verified childcare near Oakville',
  'How many listings are on TFC?',
  'How does Circle of Trust work?',
]

const STARTER_PROMPTS_TE = [
  'తెలుగు మాట్లాడే ప్లంబర్లు',
  'హోమ్ ఇన్స్పెక్టర్ & మార్ట్‌గేజ్ ఏజెంట్లు',
  'శాకాహార వంటగది ఉన్న వేదికలు',
  'VSC ధృవీకరించిన పిల్లల సంరక్షణ',
  'TFC లో ఎన్ని జాబితాలు ఉన్నాయి?',
  'సర్కిల్ ఆఫ్ ట్రస్ట్ ఎలా పనిచేస్తుంది?',
]

/** Safe inline formatter for **bold** and line breaks without dangerouslySetInnerHTML */
function FormattedText({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) return <div key={lineIdx} className="h-1" />
        const parts = line.split(/(\*\*[^*]+\*\*)/g)
        return (
          <p key={lineIdx} className="text-[13px] text-slate-100">
            {parts.map((part, idx) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={idx} className="font-semibold text-white">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <Fragment key={idx}>{part}</Fragment>
              )
            )}
          </p>
        )
      })}
    </div>
  )
}

function ResultIcon({ kind }: { kind: ChatResultCard['kind'] }) {
  switch (kind) {
    case 'tradesperson':
      return <Wrench className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
    case 'venue':
      return <Building2 className="w-3.5 h-3.5 text-fuchsia-300" aria-hidden="true" />
    case 'childcare':
      return <Baby className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
    case 'bus_buddy':
      return <Bus className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
    case 'pro_tip':
      return <Lightbulb className="w-3.5 h-3.5 text-yellow-300" aria-hidden="true" />
    default:
      return <Compass className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
  }
}

export default function AIChatWidget() {
  const { user } = useAuth()
  const { locale } = useLanguage()
  const { isOpen, pendingPrompt, pendingScope, openChat, closeChat, toggleChat, consumePendingPrompt } =
    useChat()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [scope, setScope] = useState<ChatScope>('all')
  const [isThinking, setIsThinking] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [siteIndex, setSiteIndex] = useState<SiteDataIndex | null>(null)
  const [isIndexing, setIsIndexing] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const isAuthenticated = Boolean(user && !user.isAnonymous)

  // Hydrate saved session messages once
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = sessionStorage.getItem(STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved) as ChatMessage[]
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed.slice(-24))
          }
        }
      } catch {
        // ignore storage errors
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  // Persist messages to sessionStorage
  useEffect(() => {
    try {
      if (messages.length > 0) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-24)))
      } else {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // ignore storage errors
    }
  }, [messages])

  // Keyboard shortcuts: Cmd/Ctrl+K to toggle, Esc to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        toggleChat()
      } else if (e.key === 'Escape' && isOpen) {
        closeChat()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, toggleChat, closeChat])

  // Load live site index when widget opens or auth state changes
  const ensureIndex = useCallback(
    async (force = false): Promise<SiteDataIndex> => {
      setIsIndexing(true)
      try {
        const idx = await loadSiteDataIndex(isAuthenticated, force)
        setSiteIndex(idx)
        return idx
      } finally {
        setIsIndexing(false)
      }
    },
    [isAuthenticated]
  )

  useEffect(() => {
    if (!isOpen) return
    const indexTimer = setTimeout(() => {
      void ensureIndex(false)
    }, 0)
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120)
    return () => {
      clearTimeout(indexTimer)
      clearTimeout(focusTimer)
    }
  }, [isOpen, ensureIndex])

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isThinking])

  const sendMessage = useCallback(
    async (rawText: string, overrideScope?: ChatScope) => {
      const text = rawText.trim()
      if (!text || isThinking) return

      const activeScope = overrideScope ?? scope
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: Date.now(),
      }

      setMessages((prev) => [...prev, userMsg])
      setInput('')
      setIsThinking(true)

      try {
        const idx = siteIndex && siteIndex.isAuthenticatedData === isAuthenticated
          ? siteIndex
          : await ensureIndex(false)

        const { response, llmContext } = runLocalSiteSearch(text, idx, activeScope, locale)

        // Try optional server LLM enhancement; falls back seamlessly to local smart engine
        let finalAnswer = response.answer
        let answerMode: 'llm' | 'local' = 'local'

        try {
          const historyForApi = messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          }))
          const apiRes = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: text,
              history: historyForApi,
              locale,
              contextSnapshot: llmContext,
            }),
          })
          if (apiRes.ok) {
            const data = (await apiRes.json()) as { mode?: string; answer?: string | null }
            if (data.mode === 'llm' && typeof data.answer === 'string' && data.answer.trim()) {
              finalAnswer = data.answer.trim()
              answerMode = 'llm'
            }
          }
        } catch {
          // Graceful fallback to local smart search answer
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: finalAnswer,
          results: response.results,
          suggestions: response.suggestions,
          mode: answerMode,
          timestamp: Date.now(),
        }
        setMessages((prev) => [...prev, assistantMsg])
      } finally {
        setIsThinking(false)
      }
    },
    [ensureIndex, isAuthenticated, isThinking, locale, messages, scope, siteIndex]
  )

  // Handle external openChat(prompt, scope) triggers (e.g., from Directory "How can I help you?" card)
  useEffect(() => {
    if (!isOpen || !pendingPrompt) return
    const promptToRun = pendingPrompt
    const scopeToUse = pendingScope ?? 'all'
    const timer = setTimeout(() => {
      if (pendingScope) setScope(pendingScope)
      consumePendingPrompt()
      void sendMessage(promptToRun, scopeToUse)
    }, 0)
    return () => clearTimeout(timer)
  }, [isOpen, pendingPrompt, pendingScope, consumePendingPrompt, sendMessage])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void sendMessage(input)
  }

  const clearHistory = () => {
    setMessages([])
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  const starterPrompts = locale === 'te' ? STARTER_PROMPTS_TE : STARTER_PROMPTS_EN
  const totalIndexed = siteIndex
    ? siteIndex.tradespeople.length +
      siteIndex.venues.length +
      siteIndex.childcare.length +
      siteIndex.busBuddies.length
    : 0

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => openChat()}
          className="fixed bottom-5 right-5 z-50 group inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#7C3AED] to-[#EC4899] text-white font-heading font-semibold text-sm shadow-[0_12px_34px_rgba(139,92,246,0.5)] hover:shadow-[0_14px_40px_rgba(236,72,153,0.55)] hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer border border-white/25"
          aria-label="Open TFC AI Assistant"
          title="Ask TFC AI (⌘K)"
        >
          <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
          </span>
          <span>{locale === 'te' ? 'TFC AI అడగండి' : 'Ask TFC AI'}</span>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/25 text-white/85 border border-white/15">
            ⌘K
          </kbd>
        </button>
      )}

      {/* Floating Glass Chat Drawer */}
      {isOpen && (
        <aside
          role="dialog"
          aria-label="TFC AI Community Assistant"
          className={clsx(
            'fixed z-50 flex flex-col overflow-hidden border border-violet-400/35 bg-[#1B203A]/95 backdrop-blur-2xl shadow-[0_24px_70px_rgba(4,6,18,0.85)] transition-all duration-200',
            isExpanded
              ? 'inset-3 sm:inset-6 rounded-3xl'
              : 'bottom-0 right-0 sm:bottom-5 sm:right-5 w-full sm:w-[430px] h-[85dvh] sm:h-[640px] sm:max-h-[calc(100dvh-2.5rem)] rounded-t-3xl sm:rounded-3xl'
          )}
        >
          {/* Gradient Top Header */}
          <div className="relative px-4 py-3.5 bg-gradient-to-r from-[#6D28D9]/90 via-[#7C3AED]/85 to-[#C026D3]/80 border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading font-bold text-sm text-white leading-tight flex items-center gap-1.5">
                  TFC AI Assistant
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                </h2>
                <p className="text-[11px] text-white/80 truncate">
                  {isIndexing
                    ? 'Syncing live community data...'
                    : isAuthenticated && siteIndex
                      ? `${totalIndexed} live listings indexed · Ask anything`
                      : 'Ask about TFC features, tiers & searches'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => void ensureIndex(true)}
                  disabled={isIndexing}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh live site data"
                  aria-label="Refresh live site data"
                >
                  <RefreshCw className={clsx('w-3.5 h-3.5', isIndexing && 'animate-spin')} />
                </button>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                className="hidden sm:flex w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors cursor-pointer"
                title={isExpanded ? 'Compact view' : 'Expand view'}
                aria-label={isExpanded ? 'Compact view' : 'Expand view'}
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={closeChat}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Close (Esc)"
                aria-label="Close AI Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Scope Pills */}
          <div className="px-3.5 py-2.5 bg-[#161A2E]/80 border-b border-white/[0.1] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {SCOPE_OPTIONS.map((opt) => {
              const active = scope === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setScope(opt.value)}
                  className={clsx(
                    'px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border',
                    active
                      ? 'bg-violet-500/30 text-white border-violet-400/60 shadow-[0_0_12px_rgba(139,92,246,0.28)]'
                      : 'bg-[#252C4B]/70 text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                  )}
                >
                  {locale === 'te' ? opt.labelTe : opt.labelEn}
                </button>
              )
            })}
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#242B4A]/90 border border-white/[0.12] p-4">
                  <div className="flex items-center gap-2 text-violet-300 text-xs font-semibold uppercase tracking-wider mb-1.5">
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    {locale === 'te' ? 'సైట్ మొత్తం తక్షణ శోధన' : 'Instant Cross-Site Search & Q&A'}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {locale === 'te'
                      ? 'TFC కమ్యూనిటీ పోర్టల్‌లోని నిపుణులు, వేదికలు, పిల్లల సంరక్షణ, కో-ఆప్ లేదా సైట్ నియమాల గురించి ఏదైనా అడగండి.'
                      : 'Ask me anything about TFC Community Portal — search tradespeople (plumbers, home inspectors, mortgage agents…), event venues, VSC-verified childcare, school bus buddies, GTA rates, or how Circle of Trust works.'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    {locale === 'te' ? 'ఇవి ప్రయత్నించండి' : 'Try asking'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left text-xs px-3 py-2 rounded-xl bg-[#252C4B]/90 hover:bg-violet-500/25 text-slate-200 hover:text-white border border-white/12 hover:border-violet-400/50 transition-all cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, msgIdx) => (
                <div
                  key={msg.id}
                  className={clsx(
                    'flex flex-col gap-2',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={clsx(
                      'max-w-[90%] rounded-2xl px-3.5 py-2.5',
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white rounded-br-sm shadow-[0_4px_18px_rgba(139,92,246,0.3)]'
                        : 'bg-[#242B4A]/95 border border-white/[0.12] text-slate-100 rounded-bl-sm'
                    )}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-[13px] leading-relaxed">{msg.content}</p>
                    ) : (
                      <FormattedText text={msg.content} />
                    )}
                  </div>

                  {/* Clickable Result Cards */}
                  {msg.role === 'assistant' && msg.results && msg.results.length > 0 && (
                    <div className="w-full space-y-2 mt-0.5">
                      {msg.results.map((card) => (
                        <Link
                          key={card.id}
                          href={card.href}
                          onClick={() => {
                            if (!isExpanded && window.innerWidth < 640) closeChat()
                          }}
                          className="group flex items-start justify-between gap-2.5 p-3 rounded-xl bg-[#212742]/95 hover:bg-[#2B3256] border border-white/[0.12] hover:border-violet-400/55 transition-all"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                              <ResultIcon kind={card.kind} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-heading font-semibold text-xs text-white group-hover:text-violet-300 transition-colors truncate">
                                  {card.title}
                                </span>
                                {card.rating !== undefined && card.rating > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-300 font-medium">
                                    <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                                    {card.rating.toFixed(1)}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {card.subtitle}
                                {card.meta ? ` · ${card.meta}` : ''}
                              </p>
                              {card.badges.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  {card.badges.slice(0, 4).map((b) => (
                                    <span
                                      key={b}
                                      className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-violet-500/18 text-violet-200 border border-violet-400/25"
                                    >
                                      {b}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-violet-300 shrink-0 mt-1 transition-colors" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Follow-up Suggestions on latest assistant message */}
                  {msg.role === 'assistant' &&
                    msgIdx === messages.length - 1 &&
                    msg.suggestions &&
                    msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {msg.suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void sendMessage(s)}
                            className="text-[11px] px-2.5 py-1 rounded-full bg-violet-500/15 hover:bg-violet-500/30 text-violet-200 hover:text-white border border-violet-400/30 transition-colors cursor-pointer"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))
            )}

            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-violet-200 bg-[#242B4A]/90 border border-white/10 rounded-2xl rounded-bl-sm px-3.5 py-2.5 w-fit">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:300ms]" />
                </span>
                <span>Searching TFC data...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#161A2E]/90 border-t border-white/[0.12] shrink-0"
          >
            <div className="relative flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  locale === 'te'
                    ? 'ఏదైనా ప్రశ్న లేదా శోధన టైప్ చేయండి...'
                    : 'Ask anything or search trades, venues, childcare...'
                }
                className="w-full pl-4 pr-12 py-2.5 rounded-full bg-[#242B4A] border border-white/15 focus:border-violet-400/70 text-sm text-white placeholder:text-slate-400 outline-none transition-colors"
                aria-label="Ask TFC AI"
                maxLength={500}
              />
              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white flex items-center justify-center hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                aria-label="Send question"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  )
}
