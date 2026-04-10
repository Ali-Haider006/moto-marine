# Moto Marine Digital — AI Sales Chatbot

A Next.js AI-powered chat widget for a boat & RV dealership. Floating chat widget with lead capture, boat search from live XML inventory, and OpenAI-powered conversations.

## Quick Start

```bash
npm install
cp .env.local.example .env.local
# Add your OpenAI API key to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Setup

### 1. OpenAI API Key
Create `.env.local` in the root:
```
OPENAI_API_KEY=sk-...your key here...
```

### 2. Install & Run
```bash
npm install
npm run dev
```

## Architecture

```
app/
  page.tsx                  # Demo landing page
  layout.tsx                # Root layout with fonts
  globals.css               # Tailwind + custom styles
  api/
    chat/route.ts           # OpenAI API proxy (POST /api/chat)
    inventory/route.ts      # XML feed proxy (GET /api/inventory)

components/
  ChatWidget.tsx            # Main chat widget (all state + flow logic)
  BoatCard.tsx              # Product card for boat results

lib/
  inventory.ts              # XML parsing + filtering utilities
```

## Chat Flow

1. **Lead Capture** — Name, Phone, Email (required before chatting)
2. **Intent Selection** — Buy / Service / Trade-In / Financing / General
3. **Buy Flow** — 4 guided questions → XML filtered results → boat cards
4. **Other Flows** — AI responses, ends with "team will be in touch"

## Embedding

Drop the `<ChatWidget />` component anywhere in a Next.js page:

```tsx
import ChatWidget from '@/components/ChatWidget'

export default function AnyPage() {
  return (
    <div>
      {/* your existing page content */}
      <ChatWidget />
    </div>
  )
}
```

## Tech Stack

- **Next.js 14** (App Router)
- **OpenAI** `gpt-4o` via `/api/chat`
- **Tailwind CSS** — navy/coral marine theme
- **Google Fonts** — Playfair Display + DM Sans
- No database, no auth, no CRM — demo-ready

## Notes

- Lead data is React state only (lost on refresh — intentional for demo)
- Inventory XML is proxied through `/api/inventory` to avoid CORS
- Boats are filtered in JS — OpenAI never guesses inventory
- XML parsing supports multiple element naming conventions dealers use
