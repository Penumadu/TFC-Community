import { NextRequest, NextResponse } from 'next/server'

interface ChatHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

interface ChatRequestBody {
  message?: string
  history?: ChatHistoryTurn[]
  locale?: 'en' | 'te'
  contextSnapshot?: {
    counts?: {
      tradespeople?: number
      venues?: number
      childcare?: number
      busBuddies?: number
      proTips?: number
    }
    topMatches?: Array<{
      kind: string
      title: string
      subtitle: string
      href: string
      badges?: string[]
      meta?: string
      rating?: number
    }>
    siteFacts?: string[]
  }
}

function buildSystemPrompt(locale: 'en' | 'te', contextSnapshot?: ChatRequestBody['contextSnapshot']): string {
  const counts = contextSnapshot?.counts
  const matches = contextSnapshot?.topMatches ?? []
  const facts = contextSnapshot?.siteFacts ?? []

  const matchesText =
    matches.length > 0
      ? matches
          .map(
            (m, i) =>
              `${i + 1}. [${m.kind}] ${m.title} — ${m.subtitle}${m.meta ? ` (${m.meta})` : ''}${m.rating ? ` · ★${m.rating.toFixed(1)}` : ''}${m.badges?.length ? ` · Tags: ${m.badges.join(', ')}` : ''} · Link: ${m.href}`
          )
          .join('\n')
      : 'No direct listing matches were found for this query.'

  const countsText = counts
    ? `Live site totals: ${counts.tradespeople ?? 0} tradespeople, ${counts.venues ?? 0} venues, ${counts.childcare ?? 0} childcare providers, ${counts.busBuddies ?? 0} bus buddy listings, ${counts.proTips ?? 0} pro-tips.`
    : ''

  const factsText = facts.length > 0 ? `\nRelevant site guide facts:\n${facts.join('\n')}` : ''

  return [
    'You are TFC AI, the friendly, concise community assistant for the TFC Community Portal (Halton Region & GTA Telugu families: Milton, Oakville, Burlington, Halton Hills, Mississauga, Brampton).',
    'Help users search tradespeople (including plumbers, electricians, HVAC, home inspectors, mortgage agents, etc.), event venues, childcare providers, Parent Co-op time banking, School Bus Buddy, and explain how the Circle of Trust (Tier 1/2/3, vouching, VSC, Mutual Handshake privacy) works.',
    'Rules:',
    '- Answer ONLY using the live site data and facts below. Never invent listings, phone numbers, or prices.',
    '- Keep answers concise (2–4 short sentences or crisp bullet points). The UI already displays clickable cards for every matched listing below your message, so summarize highlights and guide the user cleanly.',
    '- Never ask for or reveal private phone numbers or emails; remind users that Mutual Handshake protects personal contact details.',
    locale === 'te'
      ? '- Respond naturally in Telugu (తెలుగు) unless the user clearly wrote in English.'
      : '- Respond in English (or Telugu if the user writes in Telugu).',
    countsText,
    `Top matching records from live site search:\n${matchesText}`,
    factsText,
  ]
    .filter(Boolean)
    .join('\n\n')
}

async function callGemini(apiKey: string, systemPrompt: string, history: ChatHistoryTurn[], message: string) {
  const contents = [
    ...history.slice(-6).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content.slice(0, 800) }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ]

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 420,
        },
      }),
      signal: AbortSignal.timeout(10000),
    }
  )

  if (!res.ok) return null
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  return text || null
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: ChatHistoryTurn[],
  message: string
) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((h) => ({ role: h.role, content: h.content.slice(0, 800) })),
    { role: 'user', content: message },
  ]

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 420,
    }),
    signal: AbortSignal.timeout(10000),
  })

  if (!res.ok) return null
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const text = data.choices?.[0]?.message?.content?.trim()
  return text || null
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ChatRequestBody
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 600) : ''
    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }

    const locale: 'en' | 'te' = body.locale === 'te' ? 'te' : 'en'
    const history = Array.isArray(body.history) ? body.history : []

    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY
    const gatewayKey = process.env.AI_GATEWAY_API_KEY
    const openaiKey = process.env.OPENAI_API_KEY

    if (!geminiKey && !gatewayKey && !openaiKey) {
      return NextResponse.json({ mode: 'local', answer: null })
    }

    const systemPrompt = buildSystemPrompt(locale, body.contextSnapshot)
    let answer: string | null = null
    let provider = 'local'

    if (geminiKey) {
      answer = await callGemini(geminiKey, systemPrompt, history, message).catch(() => null)
      if (answer) provider = 'gemini'
    }

    if (!answer && gatewayKey) {
      answer = await callOpenAICompatible(
        'https://ai-gateway.vercel.sh/v1/chat/completions',
        gatewayKey,
        'google/gemini-2.5-flash',
        systemPrompt,
        history,
        message
      ).catch(() => null)
      if (answer) provider = 'vercel-ai-gateway'
    }

    if (!answer && openaiKey) {
      answer = await callOpenAICompatible(
        'https://api.openai.com/v1/chat/completions',
        openaiKey,
        'gpt-4o-mini',
        systemPrompt,
        history,
        message
      ).catch(() => null)
      if (answer) provider = 'openai'
    }

    if (!answer) {
      return NextResponse.json({ mode: 'local', answer: null })
    }

    return NextResponse.json({ mode: 'llm', provider, answer })
  } catch (err) {
    console.warn('Chat API fallback to local engine:', err)
    return NextResponse.json({ mode: 'local', answer: null })
  }
}
