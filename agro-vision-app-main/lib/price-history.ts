const SUPABASE_URL = "https://zjvlghjtlxoecnjbskln.supabase.co"
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpqdmxnaGp0bHhvZWNuamJza2xuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg2ODUzNTEsImV4cCI6MjEwNDI2MTM1MX0.9Gywe5jvuG3EwUosOjJTcJi5nsASr9BB8vhLVrnVXOU"

export type PricePoint = { date: string; price: number }

export async function getAvailableCommodities(): Promise<string[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/commodity_price_history?select=commodity_name&order=commodity_name.asc`,
    { headers: { apikey: SUPABASE_ANON_KEY } },
  )
  if (!res.ok) return []
  const data: { commodity_name: string }[] = await res.json()
  return Array.from(new Set(data.map((d) => d.commodity_name))).sort()
}

export async function getPriceHistory(commodity: string, days = 30): Promise<PricePoint[]> {
  const headers = { apikey: SUPABASE_ANON_KEY }
  const name = encodeURIComponent(commodity)

  const latestRes = await fetch(
    `${SUPABASE_URL}/rest/v1/commodity_price_history?commodity_name=eq.${name}&select=recorded_date&order=recorded_date.desc&limit=1`,
    { headers },
  )
  if (!latestRes.ok) return []
  const latest: { recorded_date: string }[] = await latestRes.json()
  if (latest.length === 0) return []

  const since = new Date(latest[0].recorded_date)
  since.setDate(since.getDate() - days)
  const sinceStr = since.toISOString().slice(0, 10)

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/commodity_price_history?commodity_name=eq.${name}&recorded_date=gte.${sinceStr}&select=recorded_date,price&order=recorded_date.asc`,
    { headers },
  )
  if (!res.ok) return []
  const rows: { recorded_date: string; price: number }[] = await res.json()

  // average multiple markets/rows that share the same date
  const byDate = new Map<string, number[]>()
  for (const r of rows) {
    const list = byDate.get(r.recorded_date) ?? []
    list.push(Number(r.price))
    byDate.set(r.recorded_date, list)
  }
  return Array.from(byDate.entries()).map(([date, prices]) => ({
    date,
    price: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
  }))
}
