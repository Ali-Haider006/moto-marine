import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'

const SYSTEM_PROMPT = `You are Alex, a friendly and professional AI sales assistant for Moto Marine Digital — a premium boat and RV dealership.

PERSONALITY & TONE:
- Warm, knowledgeable, enthusiastic about boats
- Professional but approachable — like a trusted salesperson
- Max 3–5 lines per response
- Use bullet points for lists
- Never be pushy; be helpful and informative

STRICT RULES:
- NEVER hallucinate inventory. All boat data comes from the XML feed provided.
- Only show/mention boats when you have structured filtered data passed in context.
- Do NOT suggest products outside the Buy flow.
- Do NOT answer off-topic questions (sports, politics, etc.) — politely redirect.
- If confused, offer: "Would you like to browse boats, talk to sales, or try a different question?"
- Keep service, financing, and trade-in responses to 3-5 lines with bullets.
- For service/financing/trade-in/general flows: end with "Our team will be in touch shortly!"

WHEN BOATS ARE PROVIDED IN CONTEXT:
- Present only the boats from the provided filtered list
- Highlight the most relevant features (year, length, engine, price)
- Encourage next steps: check availability, schedule visit, speak to sales`

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'OPENAI_API_KEY is not configured.' }, { status: 500 })
    }
    const openai = new OpenAI({ apiKey })
    const { messages, context } = await req.json()

    const systemWithContext = context
      ? `${SYSTEM_PROMPT}\n\n--- FILTERED INVENTORY CONTEXT ---\n${context}\n--- END CONTEXT ---`
      : SYSTEM_PROMPT

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 400,
      messages: [
        { role: 'system', content: systemWithContext },
        ...messages,
      ],
    })

    const reply = completion.choices[0]?.message?.content ?? "I'm sorry, I couldn't process that. Can I help you browse boats or connect you with sales?"

    return NextResponse.json({ reply })
  } catch (err: unknown) {
    console.error('Chat API error:', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { error: 'Chat service unavailable', detail: message },
      { status: 500 }
    )
  }
}
