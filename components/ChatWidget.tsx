'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { parseInventoryXML, filterBoats, formatBoatsAsContext, Boat, BoatFilters } from '@/lib/inventory'
import BoatCard from './BoatCard'

// ─── Types ────────────────────────────────────────────────────────────────────

type Intent = 'buy' | 'service' | 'trade' | 'finance' | 'general' | null

interface BuyFilters {
  category?: string
  minLength?: number
  maxLength?: number
  maxPrice?: number
  condition?: 'new' | 'used' | 'any'
}

type BuyStep = 'category' | 'size' | 'budget' | 'condition' | 'results' | 'done'

interface LeadInfo {
  name: string
  phone: string
  email: string
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  boats?: Boat[]
  quickReplies?: string[]
  isTyping?: boolean
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2)
}

function assistantMsg(content: string, extras?: Partial<Message>): Message {
  return { id: uid(), role: 'assistant', content, ...extras }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [lead, setLead] = useState<LeadInfo | null>(null)
  const [leadForm, setLeadForm] = useState({ name: '', phone: '', email: '' })
  const [leadError, setLeadError] = useState('')

  const [messages, setMessages] = useState<Message[]>([
    assistantMsg(
      "Hi! I'm **Alex**, the Moto Marine AI assistant. I can help you find boats, schedule service, or explore financing. Before we begin, I'll need a few details:",
    ),
  ])

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [intent, setIntent] = useState<Intent>(null)
  const [buyStep, setBuyStep] = useState<BuyStep>('category')
  const [buyFilters, setBuyFilters] = useState<BuyFilters>({})
  const [inventory, setInventory] = useState<Boat[]>([])
  const [inventoryLoaded, setInventoryLoaded] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Refs so async handlers always read current values (React state is async)
  const intentRef = useRef<Intent>(null)
  const buyStepRef = useRef<BuyStep>('category')
  const buyFiltersRef = useRef<BuyFilters>({})

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Focus input when chat opens
  useEffect(() => {
    if (open && lead) {
      setTimeout(() => inputRef.current?.focus(), 300)
    }
  }, [open, lead])

  // ─── Inventory fetch ───────────────────────────────────────────────────────

  const loadInventory = useCallback(async () => {
    if (inventoryLoaded) return
    try {
      const res = await fetch('/api/inventory')
      if (!res.ok) throw new Error('Feed unavailable')
      const xml = await res.text()
      const boats = parseInventoryXML(xml)
      setInventory(boats)
      setInventoryLoaded(true)
      return boats
    } catch {
      setInventoryLoaded(true)
      return []
    }
  }, [inventoryLoaded])

  // ─── Lead submit ──────────────────────────────────────────────────────────

  function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!leadForm.name.trim() || !leadForm.phone.trim() || !leadForm.email.trim()) {
      setLeadError('Please fill in all three fields.')
      return
    }
    if (!/\S+@\S+\.\S+/.test(leadForm.email)) {
      setLeadError('Please enter a valid email.')
      return
    }
    setLeadError('')
    const info: LeadInfo = {
      name: leadForm.name.trim(),
      phone: leadForm.phone.trim(),
      email: leadForm.email.trim(),
    }
    setLead(info)

    const firstName = info.name.split(' ')[0]
    setMessages(prev => [
      ...prev,
      assistantMsg(
        `Thanks, **${firstName}**! Great to meet you. What can I help you with today?`,
        {
          quickReplies: ['🛥️ Buy a Boat', '🔧 Schedule Service', '🔄 Trade-In', '💰 Financing', '❓ General Question'],
        }
      ),
    ])
  }

  // ─── AI call ──────────────────────────────────────────────────────────────

  async function callAI(userMessage: string, context?: string) {
    const history = messages
      .filter(m => !m.isTyping && m.role !== 'assistant' || m.role === 'assistant')
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content }))

    history.push({ role: 'user', content: userMessage })

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history, context }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Chat error')
    return data.reply as string
  }

  // ─── Buy flow ─────────────────────────────────────────────────────────────

  async function handleBuyStep(userInput: string) {
    const next = { ...buyFilters }

    if (buyStepRef.current === 'category') {
      next.category = userInput
      setBuyFilters(next); buyFiltersRef.current = next
      setBuyStep('size'); buyStepRef.current = 'size'
      addAssistantMessage(
        "Great choice! What size are you looking for? You can say something like *under 20 ft*, *20-25 ft*, or just enter a number.",
      )
      return
    }

    if (buyStepRef.current === 'size') {
      // Parse size ranges
      const nums = userInput.match(/\d+/g)?.map(Number) ?? []
      if (nums.length >= 2) {
        next.minLength = Math.min(...nums)
        next.maxLength = Math.max(...nums)
      } else if (nums.length === 1) {
        const lower = userInput.toLowerCase()
        if (lower.includes('under') || lower.includes('less') || lower.includes('max')) {
          next.maxLength = nums[0]
        } else if (lower.includes('over') || lower.includes('above') || lower.includes('min')) {
          next.minLength = nums[0]
        } else {
          next.minLength = nums[0] - 3
          next.maxLength = nums[0] + 3
        }
      }
      setBuyFilters(next); buyFiltersRef.current = next
      setBuyStep('budget'); buyStepRef.current = 'budget'
      addAssistantMessage("What's your maximum budget? (e.g. *$30,000* or *50k*)")
      return
    }

    if (buyStepRef.current === 'budget') {
      const nums = userInput.match(/[\d,]+/g)
      if (nums) {
        let budget = parseInt(nums[0].replace(/,/g, ''), 10)
        if (userInput.toLowerCase().includes('k')) budget *= 1000
        next.maxPrice = budget
      }
      setBuyFilters(next); buyFiltersRef.current = next
      setBuyStep('condition'); buyStepRef.current = 'condition'
      addAssistantMessage(
        'Last question — are you looking for a **new** or **used** boat? Or are you open to either?',
        { quickReplies: ['New', 'Used', 'Either'] }
      )
      return
    }

    if (buyStepRef.current === 'condition') {
      const lower = userInput.toLowerCase()
      next.condition = lower.includes('used') ? 'used' : lower.includes('new') ? 'new' : 'any'
      setBuyFilters(next); buyFiltersRef.current = next
      setBuyStep('results'); buyStepRef.current = 'results'

      // Show typing indicator
      addTypingIndicator()

      // Load inventory
      let boats = inventory
      if (!inventoryLoaded) {
        boats = await loadInventory() || []
      }

      // Filter
      const matched = filterBoats(boats, next as BoatFilters)
      const context = formatBoatsAsContext(matched)

      try {
        const aiReply = await callAI(
          `I filtered the inventory based on the user's preferences. Here are the matching boats. Please present them enthusiastically and prompt next steps.`,
          matched.length > 0
            ? `Filtered results (${matched.length} boats found):\n${context}`
            : 'No boats matched the exact filters.'
        )
        removeTypingIndicator()

        if (matched.length > 0) {
          setMessages(prev => [
            ...prev,
            assistantMsg(aiReply, {
              boats: matched.slice(0, 6),
              quickReplies: ['✅ Check Availability', '📅 Schedule a Visit', '📞 Speak to Sales'],
            }),
          ])
        } else {
          setMessages(prev => [
            ...prev,
            assistantMsg(aiReply, {
              quickReplies: ['🔍 Adjust Filters', '📞 Speak to Sales', '🛥️ Browse All Boats'],
            }),
          ])
        }
        setBuyStep('done'); buyStepRef.current = 'done'
      } catch {
        removeTypingIndicator()
        addAssistantMessage("I'm having trouble searching right now. Our team can help — click **Speak to Sales** below!")
      }
      return
    }

    // After results shown — hand off to general AI
    handleGeneralMessage(userInput)
  }

  // ─── Message helpers ──────────────────────────────────────────────────────

  function addAssistantMessage(content: string, extras?: Partial<Message>) {
    setMessages(prev => [...prev, assistantMsg(content, extras)])
  }

  function addTypingIndicator() {
    setMessages(prev => [...prev, { id: '__typing__', role: 'assistant', content: '', isTyping: true }])
  }

  function removeTypingIndicator() {
    setMessages(prev => prev.filter(m => m.id !== '__typing__'))
  }

  // ─── Intent handler ───────────────────────────────────────────────────────

  async function handleIntent(raw: string) {
    const lower = raw.toLowerCase()

    if (lower.includes('buy') || lower.includes('boat') || lower.includes('🛥')) {
      setIntent('buy'); intentRef.current = 'buy'
      setBuyStep('category'); buyStepRef.current = 'category'
      loadInventory()
      addAssistantMessage(
        "Awesome! Let's find you the perfect boat. 🛥️\n\nFirst — what **type** of boat are you looking for?",
        {
          quickReplies: ['Fishing', 'Pontoon', 'Bowrider', 'Cabin Cruiser', 'Jet Boat', 'Other'],
        }
      )
      return
    }

    if (lower.includes('service') || lower.includes('🔧')) {
      setIntent('service'); intentRef.current = 'service'
      setLoading(true)
      addTypingIndicator()
      try {
        const reply = await callAI('User wants to schedule service for their boat.')
        removeTypingIndicator()
        addAssistantMessage(reply, {
          quickReplies: ['📅 Book Appointment', '📞 Call Service Desk'],
        })
      } catch {
        removeTypingIndicator()
        addAssistantMessage(
          "**Service Center Hours:**\n- Mon–Fri: 8am–5pm\n- Sat: 9am–2pm\n\nCall us at **(555) 123-4567** or click below to book. Our team will be in touch shortly!",
          { quickReplies: ['📅 Book Appointment', '📞 Call Us'] }
        )
      }
      setLoading(false)
      return
    }

    if (lower.includes('trade') || lower.includes('🔄')) {
      setIntent('trade'); intentRef.current = 'trade'
      setLoading(true)
      addTypingIndicator()
      try {
        const reply = await callAI('User is interested in trading in their current boat or RV.')
        removeTypingIndicator()
        addAssistantMessage(reply, { quickReplies: ['📋 Get Trade-In Quote', '📞 Speak to Sales'] })
      } catch {
        removeTypingIndicator()
        addAssistantMessage(
          "**Trade-In Process:**\n- Quick appraisal — usually same day\n- Competitive market-value offers\n- Apply trade value toward your next purchase\n\nOur team will be in touch shortly!",
          { quickReplies: ['📋 Get a Quote', '📞 Speak to Sales'] }
        )
      }
      setLoading(false)
      return
    }

    if (lower.includes('financ') || lower.includes('💰')) {
      setIntent('finance'); intentRef.current = 'finance'
      setLoading(true)
      addTypingIndicator()
      try {
        const reply = await callAI('User wants to explore financing options for buying a boat.')
        removeTypingIndicator()
        addAssistantMessage(reply, { quickReplies: ['📝 Apply Now', '📞 Talk to Finance Team'] })
      } catch {
        removeTypingIndicator()
        addAssistantMessage(
          "**Financing Options:**\n- Rates from **3.99% APR**\n- Terms up to **20 years**\n- Quick online pre-approval\n- We work with 15+ lenders\n\nOur team will be in touch shortly!",
          { quickReplies: ['📝 Apply Now', '📞 Talk Finance'] }
        )
      }
      setLoading(false)
      return
    }

    // General question
    setIntent('general'); intentRef.current = 'general'
    handleGeneralMessage(raw)
  }

  // ─── General AI handler ───────────────────────────────────────────────────

  async function handleGeneralMessage(userMessage: string) {
    setLoading(true)
    addTypingIndicator()
    try {
      const reply = await callAI(userMessage)
      removeTypingIndicator()
      addAssistantMessage(reply)
    } catch {
      removeTypingIndicator()
      addAssistantMessage(
        "I'm having a moment — sorry about that! Try rephrasing, or click one of the options below.",
        { quickReplies: ['🛥️ Browse Boats', '📞 Talk to Sales', '🔄 Start Over'] }
      )
    }
    setLoading(false)
  }

  // ─── Send message ─────────────────────────────────────────────────────────

  async function handleSend(text?: string) {
    const msg = (text ?? input).trim()
    if (!msg || loading) return
    setInput('')

    // Add user message
    setMessages(prev => [...prev, { id: uid(), role: 'user', content: msg }])

    // Route by intent
    if (!intentRef.current) {
      await handleIntent(msg)
    } else if (intentRef.current === 'buy' && buyStepRef.current !== 'done') {
      await handleBuyStep(msg)
    } else {
      await handleGeneralMessage(msg)
    }
  }

  // ─── Quick reply ──────────────────────────────────────────────────────────

  function handleQuickReply(reply: string) {
    // Handle meta actions
    if (reply.includes('Start Over') || reply.includes('Adjust Filters')) {
      setIntent(null); intentRef.current = null
      setBuyStep('category'); buyStepRef.current = 'category'
      setBuyFilters({})
      const firstName = lead?.name.split(' ')[0] ?? 'there'
      setMessages(prev => [
        ...prev,
        { id: uid(), role: 'user', content: reply },
        assistantMsg(
          `No problem, ${firstName}! What can I help you with?`,
          { quickReplies: ['🛥️ Buy a Boat', '🔧 Schedule Service', '🔄 Trade-In', '💰 Financing', '❓ General Question'] }
        ),
      ])
      return
    }
    handleSend(reply)
  }

  // ─── Render markdown-ish (bold, line breaks) ──────────────────────────────

  function renderText(text: string) {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={i} className="italic text-ocean-400">{part.slice(1, -1)}</em>
      }
      return part.split('\n').map((line, j) => (
        <span key={`${i}-${j}`}>
          {j > 0 && <br />}
          {line}
        </span>
      ))
    })
  }

  // ─── UI ───────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Floating toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-6 right-6 z-50 w-16 h-16 rounded-full bg-gradient-to-br from-coral-400 to-coral-600 shadow-2xl flex items-center justify-center hover:scale-110 transition-all duration-300 animate-pulse-ring"
        aria-label="Toggle chat"
      >
        {open ? (
          <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        )}
        {/* Notification dot */}
        {!open && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-ocean-400 rounded-full border-2 border-navy-900 animate-bounce-subtle" />
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[85vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-white/10 animate-slide-up"
          style={{ background: 'linear-gradient(180deg, #0f2040 0%, #0a1628 100%)' }}
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10"
            style={{ background: 'linear-gradient(135deg, #1a3055 0%, #0f2040 100%)' }}
          >
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-ocean-400 to-coral-400 flex items-center justify-center font-display font-bold text-white text-lg">
                A
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-navy-800" />
            </div>
            <div>
              <div className="font-semibold text-white text-sm font-body">Alex — AI Sales Assistant</div>
              <div className="text-xs text-ocean-400">Moto Marine Digital • Online now</div>
            </div>
            <button onClick={() => setOpen(false)} className="ml-auto text-white/40 hover:text-white/80 transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto chat-scroll px-4 py-4 space-y-4 min-h-0">
            {messages.map(msg => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                {msg.isTyping ? (
                  <div className="flex items-center gap-1 bg-navy-800 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3">
                    <span className="typing-dot w-2 h-2 rounded-full bg-ocean-400 inline-block" />
                    <span className="typing-dot w-2 h-2 rounded-full bg-ocean-400 inline-block" />
                    <span className="typing-dot w-2 h-2 rounded-full bg-ocean-400 inline-block" />
                  </div>
                ) : (
                  <div className="max-w-[90%] space-y-3">
                    {msg.role === 'assistant' ? (
                      <div className="bg-navy-800/80 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-white/90 font-body leading-relaxed whitespace-pre-wrap">
                        {/* Lead capture form inside first message */}
                        {!lead && msg === messages[0] ? (
                          <div>
                            <p className="mb-3 text-white/80">{renderText(msg.content)}</p>
                            <LeadForm
                              form={leadForm}
                              onChange={setLeadForm}
                              onSubmit={handleLeadSubmit}
                              error={leadError}
                            />
                          </div>
                        ) : (
                          renderText(msg.content)
                        )}
                      </div>
                    ) : (
                      <div className="bg-gradient-to-br from-coral-500 to-coral-600 rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white font-body leading-relaxed">
                        {msg.content}
                      </div>
                    )}

                    {/* Boat cards */}
                    {msg.boats && msg.boats.length > 0 && (
                      <div className="space-y-2">
                        {msg.boats.map((boat, i) => (
                          <BoatCard key={i} boat={boat} />
                        ))}
                      </div>
                    )}

                    {/* Quick replies */}
                    {msg.quickReplies && lead && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {msg.quickReplies.map(r => (
                          <button
                            key={r}
                            onClick={() => handleQuickReply(r)}
                            disabled={loading}
                            className="text-xs px-3 py-1.5 rounded-full border border-ocean-400/50 text-ocean-400 hover:bg-ocean-400/10 hover:border-ocean-400 transition-all duration-200 disabled:opacity-40"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Sticky CTA bar */}
          <div className="flex gap-1 px-3 py-2 border-t border-white/10 bg-navy-900/60">
            {[
              { icon: '📞', label: 'Talk to Sales' },
              { icon: '✅', label: 'Availability' },
              { icon: '📝', label: 'Financing' },
            ].map(cta => (
              <button
                key={cta.label}
                onClick={() => lead && handleQuickReply(`${cta.icon} ${cta.label}`)}
                disabled={!lead}
                className="flex-1 text-xs py-1.5 rounded-lg border border-white/10 text-white/60 hover:text-white hover:border-coral-400/50 hover:bg-coral-400/5 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {cta.icon} {cta.label}
              </button>
            ))}
          </div>

          {/* Input area */}
          <div className="flex items-center gap-2 px-3 py-3 border-t border-white/10 bg-navy-900/80">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              disabled={!lead || loading}
              placeholder={lead ? 'Type a message…' : 'Please fill in your details above…'}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-ocean-400/50 focus:bg-white/8 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            />
            <button
              onClick={() => handleSend()}
              disabled={!lead || loading || !input.trim()}
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-coral-400 to-coral-600 flex items-center justify-center hover:opacity-90 transition-all disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
            >
              <svg className="w-4 h-4 text-white translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  )
}

// ─── Lead Form ─────────────────────────────────────────────────────────────

function LeadForm({
  form,
  onChange,
  onSubmit,
  error,
}: {
  form: { name: string; phone: string; email: string }
  onChange: (f: { name: string; phone: string; email: string }) => void
  onSubmit: (e: React.FormEvent) => void
  error: string
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-2 mt-1">
      {(['name', 'phone', 'email'] as const).map(field => (
        <input
          key={field}
          type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
          placeholder={field === 'name' ? 'Full Name' : field === 'phone' ? 'Phone Number' : 'Email Address'}
          value={form[field]}
          onChange={e => onChange({ ...form, [field]: e.target.value })}
          className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder-white/35 focus:outline-none focus:border-ocean-400/60 transition-colors"
        />
      ))}
      {error && <p className="text-red-400 text-xs">{error}</p>}
      <button
        type="submit"
        className="w-full py-2 rounded-lg bg-gradient-to-r from-coral-400 to-coral-600 text-white text-sm font-semibold hover:opacity-90 transition-opacity mt-1"
      >
        Start Chat →
      </button>
    </form>
  )
}
