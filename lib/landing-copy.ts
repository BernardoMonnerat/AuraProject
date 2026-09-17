/**
 * Every string on the landing page lives here. To ship a Portuguese version, translate this file.
 * Status is honest: "available" is live today, "soon" is designed but not connected.
 */
export type Status = "available" | "soon";

export const LANDING = {
  nav: { how: "How it works", compare: "Compare", capabilities: "Capabilities", pricing: "Pricing", signIn: "Sign in", cta: "Try Aura" },

  hero: {
    badge: "Early access",
    headline: ["One AI.", "Multiple minds."],
    sub: "Aura connects the world's best AI models and chooses, compares and combines them for every task. You ask once. Aura answers with the right intelligence.",
    cta: "Try Aura",
    secondary: "See how it works",
    note: "Free during early access. No card needed.",
    caption: "Every mind, working as one.",
  },

  auto: {
    title: "You don't need to know which AI is best.",
    titleAccent: "Aura does.",
    body: "Ask anything. Aura reads the request, weighs reasoning, speed, cost and context, and routes it to the model most likely to get it right. You see which mind answered, without ever having to choose.",
    steps: [
      { title: "You ask", body: "One place, one message." },
      { title: "Aura analyzes", body: "Task type, depth, length, code, research." },
      { title: "Selects the intelligence", body: "The model most likely to get it right." },
      { title: "You get the answer", body: "With the mind that produced it, named." },
    ],
    examples: [
      { task: "Debug this function", route: "coding-strong model" },
      { task: "Plan a product launch", route: "reasoning model" },
      { task: "What's the capital of Peru?", route: "fast model" },
      { task: "Summarize this 80-page report", route: "long-context model" },
    ],
    reveal: ["Analyzing your request", "Choosing the best intelligence", "Using Claude"],
  },

  synthesis: {
    kicker: "Compare and synthesize",
    title: "One question. Three perspectives. One better answer.",
    body: "Send the same question to up to three models and read them side by side. Then let Aura take the strongest points of each and write the answer none of them wrote alone.",
    cta: "Create Aura Answer",
    panelTitle: "Aura Synthesis",
    columns: [
      { model: "GPT", provider: "openai", line: "Lays out the trade-offs clearly, misses the edge case." },
      { model: "Claude", provider: "anthropic", line: "Catches the edge case, keeps the structure tight." },
      { model: "Gemini", provider: "google", line: "Brings a data point the other two skipped." },
    ],
    result: "The trade-offs from A, the edge case from B, the data point from C — resolved into one answer, contradictions settled, filler removed.",
  },

  council: {
    title: "Aura Council",
    status: "soon" as Status,
    body: "Several minds analyze the same question, challenge and complement each other, and a final judge writes the consolidated answer. Coming after early access.",
  },

  capabilities: {
    title: "What you can do with Aura",
    body: "A single interface, with the right mind for each of these. Everything marked \u201cSoon\u201d is designed and on the roadmap; nothing here pretends to be ready before it is.",
    items: [
      { title: "Chat and research", body: "Ask, follow up, go deep.", status: "available" as Status },
      { title: "Write", body: "Emails, essays, scripts, posts.", status: "available" as Status },
      { title: "Build strategies", body: "Plans, positioning, decisions.", status: "available" as Status },
      { title: "Code", body: "Write, review, refactor, debug.", status: "available" as Status },
      { title: "Compare models", body: "Up to three, side by side.", status: "available" as Status },
      { title: "Synthesize answers", body: "The best of each, in one.", status: "available" as Status },
      { title: "Plan a business", body: "From idea to numbers.", status: "available" as Status },
      { title: "Summarize", body: "Long text into what matters.", status: "available" as Status },
      { title: "Create campaigns", body: "Messaging, angles, copy.", status: "available" as Status },
      { title: "Analyze documents", body: "PDF, DOCX, spreadsheets.", status: "soon" as Status },
      { title: "Analyze data", body: "Tables, trends, charts.", status: "soon" as Status },
      { title: "Search the web", body: "Current information, cited.", status: "soon" as Status },
      { title: "Build websites", body: "Landing pages and sites.", status: "soon" as Status },
      { title: "Run minds in parallel", body: "Council mode.", status: "soon" as Status },
    ],
  },

  creative: {
    kicker: "Aura Creative",
    status: "soon" as Status,
    title: "Not just answers. Things.",
    body: "Aura is built to become a place where the best minds don't only reply — they make. The interface is ready; the tools connect one by one.",
    items: ["Websites", "Landing pages", "Apps", "Images", "Marketing creatives", "Presentations"],
  },

  pricing: {
    title: "Simple plans",
    body: "Free while we learn what people use. Paid plans open to early-access members first.",
    tiers: [
      { name: "Free", price: "R$0", note: "during early access", items: ["Limited messages per day", "Aura Auto", "All models available now", "Compare and synthesis"], cta: "Try Aura", href: "/login", highlight: true },
      { name: "Pro", price: "Coming soon", note: "", items: ["More usage", "Premium models", "Longer context", "Priority access"], cta: "Notify me", href: "#early-access", highlight: false },
      { name: "Business", price: "Coming soon", note: "", items: ["Team workspace", "Shared chats", "Usage controls", "Business integrations"], cta: "Notify me", href: "#early-access", highlight: false },
    ],
  },

  waitlist: {
    title: "Join Aura early access",
    body: "We onboard in small groups. Tell us how you use AI and we'll email you when your access is ready.",
    fields: { name: "Name", email: "Email", whatsapp: "WhatsApp (optional)", use: "Main use of AI" },
    uses: ["Work and business", "Coding", "Research and learning", "Writing and content", "Personal", "Other"],
    cta: "Join waitlist",
    done: "You're on the list.",
    doneBody: "We'll email you when your access is ready.",
  },

  footer: {
    tagline: "The best AI for every task.",
    disclaimer: "Aura is an independent product and is not affiliated with or endorsed by the AI providers shown. Model and company names are used descriptively.",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Pricing", href: "#pricing" },
      { label: "Early access", href: "#early-access" },
      { label: "Sign in", href: "/login" },
    ],
  },
} as const;
