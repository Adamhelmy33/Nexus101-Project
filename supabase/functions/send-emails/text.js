// The words of each email. Plain functions, so they can be checked without sending anything.
export const SITE = 'https://nexus101.vercel.app'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const list = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`

export function compose({ kind, to_name, payload, stop_token }) {
  const first = String(to_name || '').trim().split(/\s+/)[0] || 'there'
  let subject, lines, items, button, href
  if (kind === 'release') {
    const mods = payload.modules
    const levels = new Set(mods.map(m => `${m.subject}/${m.level}`))
    subject = `${list(mods.slice(0, 2).map(m => m.title))}${mods.length > 2 ? ' and more' : ''} ${mods.length > 1 ? 'are' : 'is'} out`
    lines = [`You asked us to tell you when ${mods.length > 1 ? 'these come' : 'this comes'} out, and ${mods.length > 1 ? 'they are' : 'it is'} on the website now:`]
    items = mods.map(m => m.title)
    button = 'Open the website'
    href = levels.size === 1 ? `${SITE}/store/uh/${[...levels][0]}` : `${SITE}/store`
  } else if (kind === 'announce') {
    // Written for one launch and queued by hand: { subject, lines, items, button, path }
    ;({ subject, lines, items, button } = payload)
    href = SITE + payload.path
  } else {
    subject = 'Your Nexus 101 booking is not finished'
    lines = ['You picked these on the website, but the booking was never sent:']
    items = payload.items.map(i => `${i.module} (${i.pick})`)
    button = 'Finish my booking'
    href = `${SITE}/book/${payload.subject}/${payload.level}`
    lines.push('If something stopped you, reply to this email or message us on WhatsApp at +20 12 23262295. If you changed your mind, you can ignore this. We will not remind you about it again.')
  }
  const stop = `${SITE}/stop-emails?t=${stop_token}`
  const text = [`Hi ${first},`, lines[0], items.map(i => `- ${i}`).join('\n'), `${button}: ${href}`, ...lines.slice(1), 'Nexus 101', `Stop these emails: ${stop}`].join('\n\n')
  const p = (s) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${s}</p>`
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#14213a">
  <div style="background:#0a1628;color:#ffffff;padding:20px 24px;border-radius:14px 14px 0 0;font-size:20px;letter-spacing:1px"><b>NEXUS</b> 101</div>
  <div style="border:1px solid #dbe3f0;border-top:0;border-radius:0 0 14px 14px;padding:24px">
    ${p(`Hi ${esc(first)},`)}${p(esc(lines[0]))}
    <ul style="margin:0 0 20px;padding-left:20px;font-size:16px;line-height:1.6">${items.map(i => `<li><b>${esc(i)}</b></li>`).join('')}</ul>
    <p style="margin:0 0 20px"><a href="${esc(href)}" style="display:inline-block;background:#f0a500;color:#0a1628;font-weight:bold;font-size:16px;padding:14px 22px;border-radius:12px;text-decoration:none">${esc(button)}</a></p>
    ${lines.slice(1).map(l => p(esc(l))).join('')}
    <p style="margin:0;font-size:13px;color:#53617a"><a href="${esc(stop)}" style="color:#53617a">Stop these emails</a></p>
  </div>
</div>`
  return { subject, text, html, stop }
}
