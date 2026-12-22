// Read by Money main Calc with IMPORTDATA: the EGP each test lost to codes,
// friend rewards, feedback and hand discounts on verified bookings since `from`.
// Totals only, no student details. The key is in server_settings.
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const text = (status: number, body: string) => new Response(body, { status, headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' } })
const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams
  const { data: key } = await db.from('server_settings').select('value').eq('name', 'calc_key').maybeSingle()
  if (!key || q.get('key') !== key.value) return text(403, 'Not allowed')
  const from = q.get('from') || ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return text(400, 'Bad date')
  const { data, error } = await db.rpc('code_discount_totals', { p_from: from })
  if (error) return text(500, 'Error')
  return text(200, ['Module,Item,EGP off,Bookings', ...data.map((r: any) => [cell(r.module), cell(r.item), Number(r.egp), r.bookings].join(','))].join('\n'))
})
