import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const res = await fetch(
      'https://motomarinedigital.com/feeds/demo-feed/WinboatsWebXMLAllRevA.xml',
      { next: { revalidate: 300 } } // cache 5 min
    )
    if (!res.ok) throw new Error(`Feed returned ${res.status}`)
    const xml = await res.text()
    return new NextResponse(xml, {
      headers: { 'Content-Type': 'application/xml' },
    })
  } catch (err) {
    console.error('Inventory fetch error:', err)
    return NextResponse.json({ error: 'Failed to fetch inventory' }, { status: 500 })
  }
}
