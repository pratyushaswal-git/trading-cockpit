import { Hono } from 'hono'
import { handle } from 'hono/vercel'
import { Bot, InlineKeyboard, webhookCallback } from 'grammy'

export const config = { runtime: 'edge' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

// strip trailing slash so `${appUrl}/review` never becomes `…app//review`
const appUrl = (process.env.VITE_APP_URL ?? 'https://cockpit.vercel.app').replace(/\/+$/, '')

function buildBot() {
  const bot = new Bot(env('TELEGRAM_BOT_TOKEN'))

  bot.command('start', async (ctx) => {
    const kb = new InlineKeyboard().webApp('Open Cockpit →', appUrl)
    await ctx.reply(
      'Welcome to *Cockpit* — gate every trade, log it in seconds, review it nightly.\n\nTap below to open.',
      { parse_mode: 'Markdown', reply_markup: kb },
    )
  })

  bot.command('review', async (ctx) => {
    const kb = new InlineKeyboard().webApp('Open review queue →', `${appUrl}/review`)
    await ctx.reply('Time to review your closed trades.', { reply_markup: kb })
  })

  return bot
}

const app = new Hono().basePath('/api')

app.post('/bot', (c) => {
  const bot = buildBot()
  const handler = webhookCallback(bot, 'hono', {
    secretToken: env('TELEGRAM_WEBHOOK_SECRET'),
  })
  return handler(c)
})

export default handle(app)
