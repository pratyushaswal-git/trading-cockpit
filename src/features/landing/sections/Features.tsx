const FEATURES = [
  {
    title: 'The Gate',
    body: 'Checklist before every trade. Server-validated — you can\'t fake your way past it.',
    icon: GateIcon,
  },
  {
    title: 'Habit loop',
    body: 'Nightly Telegram nudge walks you through the trades you haven\'t reviewed yet.',
    icon: BellIcon,
  },
  {
    title: 'Strategy presets',
    body: 'Different rule sets per playbook. Pick one when logging; stats break down per strategy.',
    icon: StackIcon,
  },
  {
    title: 'Mistake tagging',
    body: 'Tag what went wrong on each loss. Discover what actually costs you money.',
    icon: TagIcon,
  },
  {
    title: 'Discipline score',
    body: 'A single recency-weighted headline metric that punishes rule-breaks.',
    icon: TargetIcon,
  },
  {
    title: 'Shareable summary',
    body: 'Render your discipline + equity curve to a card the bot DMs to you. Forward anywhere.',
    icon: ShareIcon,
  },
]

export function Features() {
  return (
    <section className="border-t border-border/60 px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs uppercase tracking-[0.2em] text-gold">Features</span>
          <h2 className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
            Built for the trader who already knows the rules.
          </h2>
          <p className="mt-3 text-ink-dim">
            Everything you need to enforce your own discipline. Nothing you don't.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, body, icon: Icon }) => (
            <div
              key={title}
              className="group rounded-2xl border border-border bg-surface p-5 transition motion-safe:hover:-translate-y-0.5 hover:border-gold-dim/60"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
                <Icon />
              </div>
              <h3 className="font-display text-lg text-ink">{title}</h3>
              <p className="mt-1 text-sm text-ink-dim">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// --- Minimal line icons (match the in-app icon style: stroke-only, 22×22) ---

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

function GateIcon() {
  return (
    <Svg>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <path d="M9 4v16M15 4v16" />
    </Svg>
  )
}

function BellIcon() {
  return (
    <Svg>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9Z" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Svg>
  )
}

function StackIcon() {
  return (
    <Svg>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </Svg>
  )
}

function TagIcon() {
  return (
    <Svg>
      <path d="M20.6 13.4 12 22l-9-9 8.6-8.6a2 2 0 0 1 1.4-.6H20a2 2 0 0 1 2 2v6a2 2 0 0 1-.6 1.4Z" />
      <circle cx="17" cy="7" r="1.3" />
    </Svg>
  )
}

function TargetIcon() {
  return (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" />
    </Svg>
  )
}

function ShareIcon() {
  return (
    <Svg>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5 15.4 17.5" />
      <path d="M15.4 6.5 8.6 10.5" />
    </Svg>
  )
}
