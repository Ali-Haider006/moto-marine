export interface Boat {
  year: number
  make: string
  model: string
  length: number
  engine: string
  price: number
  condition: 'new' | 'used'
  category: string
  stock: string
  imageUrl?: string
}

export interface BoatFilters {
  category?: string      // e.g. "Fishing", "Pontoon", "Bowrider"
  minLength?: number
  maxLength?: number
  maxPrice?: number
  condition?: 'new' | 'used' | 'any'
}

function getText(el: Element, tag: string): string {
  return el.querySelector(tag)?.textContent?.trim() ?? ''
}

export function parseInventoryXML(xml: string): Boat[] {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xml, 'application/xml')

  // Try different element names that dealers commonly use
  const items = Array.from(
    doc.querySelectorAll('boat, Boat, item, Item, unit, Unit, vehicle, Vehicle')
  )

  if (items.length === 0) {
    // Fallback: grab all leaf-group elements
    const all = Array.from(doc.querySelectorAll('*'))
    // Log structure for debugging
    console.log('XML root:', doc.documentElement.tagName)
    console.log('Top-level children:', Array.from(doc.documentElement.children).map(c => c.tagName).slice(0, 10))
  }

  const boats: Boat[] = []

  for (const el of items) {
    const category = getText(el, 'Category') || getText(el, 'category') || getText(el, 'Type') || getText(el, 'type') || ''
    
    // Filter out motors/trailers/accessories
    const categoryLower = category.toLowerCase()
    if (
      categoryLower.includes('motor') ||
      categoryLower.includes('trailer') ||
      categoryLower.includes('accessory') ||
      categoryLower.includes('part') ||
      categoryLower.includes('engine')
    ) continue

    const yearStr = getText(el, 'Year') || getText(el, 'year') || getText(el, 'ModelYear') || '0'
    const priceStr = getText(el, 'Price') || getText(el, 'price') || getText(el, 'MSRP') || getText(el, 'SalePrice') || '0'
    const lengthStr = getText(el, 'Length') || getText(el, 'length') || getText(el, 'LOA') || '0'
    const conditionRaw = getText(el, 'Condition') || getText(el, 'condition') || getText(el, 'NewUsed') || 'new'

    const price = parseFloat(priceStr.replace(/[^0-9.]/g, ''))
    const length = parseFloat(lengthStr.replace(/[^0-9.]/g, ''))
    const year = parseInt(yearStr, 10)

    if (!year || isNaN(price) || price <= 0) continue

    const condition = conditionRaw.toLowerCase().includes('used') ? 'used' : 'new'

    boats.push({
      year,
      make: getText(el, 'Make') || getText(el, 'make') || getText(el, 'Manufacturer') || '',
      model: getText(el, 'Model') || getText(el, 'model') || '',
      length,
      engine: getText(el, 'Engine') || getText(el, 'engine') || getText(el, 'EngineMake') || getText(el, 'Horsepower') || '',
      price,
      condition,
      category,
      stock: getText(el, 'StockNumber') || getText(el, 'Stock') || getText(el, 'ID') || '',
      imageUrl: getText(el, 'Image') || getText(el, 'image') || getText(el, 'PhotoURL') || undefined,
    })
  }

  return boats
}

export function filterBoats(boats: Boat[], filters: BoatFilters): Boat[] {
  return boats.filter(boat => {
    if (filters.category) {
      const cat = boat.category.toLowerCase()
      const filter = filters.category!.toLowerCase()
      // Fuzzy category match
      if (
        !cat.includes(filter) &&
        !filter.includes(cat) &&
        !isCategoryMatch(cat, filter)
      ) return false
    }

    if (filters.maxPrice && boat.price > filters.maxPrice) return false
    if (filters.minLength && boat.length < filters.minLength) return false
    if (filters.maxLength && boat.length > filters.maxLength) return false

    if (filters.condition && filters.condition !== 'any') {
      if (boat.condition !== filters.condition) return false
    }

    return true
  })
}

function isCategoryMatch(category: string, filter: string): boolean {
  const aliases: Record<string, string[]> = {
    fishing: ['bass', 'bay', 'offshore', 'walleye', 'jon', 'aluminum'],
    pontoon: ['tri-toon', 'tritoon', 'party barge'],
    bowrider: ['runabout', 'sport', 'deck boat'],
    sailboat: ['sail', 'sloop', 'catamaran'],
    cabin: ['cruiser', 'express', 'flybridge'],
    jet: ['personal watercraft', 'pwc', 'waverunner', 'jetski'],
  }
  for (const [key, vals] of Object.entries(aliases)) {
    if ((filter.includes(key) || key.includes(filter)) && vals.some(v => category.includes(v))) return true
    if (vals.some(v => filter.includes(v)) && (category.includes(key) || vals.some(v => category.includes(v)))) return true
  }
  return false
}

export function formatBoatsAsContext(boats: Boat[]): string {
  if (boats.length === 0) return 'No boats matched the filters.'
  return boats
    .slice(0, 8)
    .map(b =>
      `[${b.stock || 'N/A'}] ${b.year} ${b.make} ${b.model} | ${b.length}ft | ${b.engine} | $${b.price.toLocaleString()} | ${b.condition.toUpperCase()} | Category: ${b.category}`
    )
    .join('\n')
}
