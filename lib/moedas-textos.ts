/**
 * Textos do site fora do português com a moeda de cada idioma (2.20.0). Os textos em inglês e as traduções foram
 * escritos quando a Aura só vendia em real com Pix; aqui eles se ajustam sozinhos para quem compra de fora:
 *
 * 1. Todo "R$ 109,90" vira o preço na moeda do idioma (lib/moedas.ts). Valores de concorrentes ("cerca de R$ 100" do
 *    ChatGPT Plus, R$ 149 do Bolt, R$ 621 de tudo separado) viram o preço delas no país; "R$ 3,33 por dia" é recalculado.
 * 2. Frases sobre "em reais" e "Pix" trocam pelas de TEXTOS (abaixo), já traduzidas. `null` tira o item da lista.
 *    "{moeda}" vira o código da moeda (USD, EUR...).
 * O português não muda. Para um texto novo que fale de real ou Pix, acrescente aqui o caminho dele.
 */
import type { Lang } from "./idiomas";
import { converter, fatorDe, formatarMoeda, moedaDe, precoConcorrente, REAL_POR_DOLAR, CASAS, type Moeda } from "./moedas";

type Fora = Exclude<Lang, "pt">;
const ORDEM: Fora[] = ["en", "es", "fr", "de", "it", "ru", "ar", "zh", "ja"];
type Linha = [string, string, string, string, string, string, string, string, string] | null;

/** bloco → caminho (pontos; números são posições em listas) → texto em en, es, fr, de, it, ru, ar, zh, ja. */
const TEXTOS: Record<string, Record<string, Linha>> = {
  empresas: {
    "meta.description": [
      "The best AIs for your whole team in one subscription, billed in your currency. Manager dashboard, company instructions, marketing and paid ads hub, AI task board, Studio and Aura Code. From 10 people, a lower price per person.",
      "Las mejores IA para todo tu equipo en una sola suscripción, cobrada en tu moneda. Panel del gestor, instrucciones de la empresa, centro de marketing y anuncios, tablero de tareas con IA, Studio y Aura Code. Desde 10 personas, precio más bajo por persona.",
      "Les meilleures IA pour toute votre équipe dans un seul abonnement, facturé dans votre devise. Tableau de bord du responsable, consignes de l'entreprise, centre marketing et publicité, tableau de tâches avec IA, Studio et Aura Code. Dès 10 personnes, un prix plus bas par personne.",
      "Die besten KIs für dein ganzes Team in einem Abo, abgerechnet in deiner Währung. Dashboard für Verantwortliche, Firmenanweisungen, Marketing- und Werbezentrale, KI-Aufgabenboard, Studio und Aura Code. Ab 10 Personen günstiger pro Person.",
      "Le migliori IA per tutto il tuo team in un solo abbonamento, addebitato nella tua valuta. Pannello del responsabile, istruzioni aziendali, centro marketing e annunci, bacheca delle attività con IA, Studio e Aura Code. Da 10 persone, prezzo più basso a persona.",
      "Лучшие ИИ для всей команды в одной подписке, с оплатой в долларах США. Панель руководителя, инструкции компании, центр маркетинга и рекламы, доска задач с ИИ, Studio и Aura Code. От 10 человек — ниже цена за человека.",
      "أفضل أنظمة الذكاء الاصطناعي لفريقك كله في اشتراك واحد، يُدفع بعملتك. لوحة للمدير، تعليمات الشركة، مركز للتسويق والإعلانات، لوحة مهام بالذكاء الاصطناعي، Studio وAura Code. من 10 أشخاص، سعر أقل للشخص.",
      "全团队共享最好的 AI，一份订阅，以您的货币计费。管理者面板、公司指令、营销与广告中心、AI 任务看板、Studio 和 Aura Code。10 人起，人均价格更低。",
      "チーム全員に最高の AI を、ひとつのサブスクリプションで。お支払いは現地通貨。管理者ダッシュボード、会社の指示、マーケティング・広告運用ハブ、AI タスクボード、Studio、Aura Code。10人以上で1人あたりの料金が下がります。",
    ],
    sub: [
      "The best AIs for the whole team in one subscription, billed in your currency. Marketing, paid ads and tasks in one place, while the manager sets the rules and tracks each person's usage.",
      "Las mejores IA para todo el equipo en una sola suscripción, cobrada en tu moneda. Marketing, anuncios y tareas en un solo lugar, mientras el gestor define las reglas y sigue el uso de cada persona.",
      "Les meilleures IA pour toute l'équipe dans un seul abonnement, facturé dans votre devise. Marketing, publicité et tâches au même endroit, pendant que le responsable fixe les règles et suit l'usage de chacun.",
      "Die besten KIs für das ganze Team in einem Abo, abgerechnet in deiner Währung. Marketing, Werbung und Aufgaben an einem Ort, während die Leitung die Regeln festlegt und die Nutzung jeder Person sieht.",
      "Le migliori IA per tutto il team in un solo abbonamento, addebitato nella tua valuta. Marketing, annunci e attività in un unico posto, mentre il responsabile stabilisce le regole e segue l'uso di ciascuno.",
      "Лучшие ИИ для всей команды в одной подписке, с оплатой в долларах США. Маркетинг, реклама и задачи в одном месте, а руководитель задаёт правила и видит использование каждого.",
      "أفضل أنظمة الذكاء الاصطناعي للفريق كله في اشتراك واحد، يُدفع بعملتك. التسويق والإعلانات والمهام في مكان واحد، بينما يضع المدير القواعد ويتابع استخدام كل شخص.",
      "全团队共享最好的 AI，一份订阅，以您的货币计费。营销、广告和任务集中在一处，管理者制定规则并查看每个人的使用情况。",
      "最高の AI をチーム全員に、ひとつのサブスクリプションで。お支払いは現地通貨。マーケティング、広告運用、タスクをひとつの場所にまとめ、管理者がルールを決めて一人ひとりの利用状況を把握できます。",
    ],
    "selos.0": ["Card, in your currency", "Tarjeta, en tu moneda", "Carte, dans votre devise", "Karte, in deiner Währung", "Carta, nella tua valuta", "Карта, в долларах США", "بطاقة، بعملتك", "银行卡，以您的货币", "カード払い、現地通貨"],
    planosSub: [
      "Price per person. The bigger the team, the lower the price. Buy right here by card.",
      "Precio por persona. Cuanto más grande el equipo, menor el precio. Compra aquí mismo con tarjeta.",
      "Prix par personne. Plus l'équipe est grande, plus le prix baisse. Achetez ici par carte.",
      "Preis pro Person. Je größer das Team, desto niedriger der Preis. Direkt hier per Karte kaufen.",
      "Prezzo a persona. Più grande è il team, più basso è il prezzo. Acquista qui con carta.",
      "Цена за человека. Чем больше команда, тем ниже цена. Покупка прямо здесь картой.",
      "السعر لكل شخص. كلما كبر الفريق قل السعر. اشترِ هنا بالبطاقة.",
      "按人计价。团队越大，价格越低。在这里直接用银行卡购买。",
      "1人あたりの料金です。チームが大きいほど安くなります。このページからカードで購入できます。",
    ],
    "faq.0.1": [
      "You choose how many people will use it and pay per person, by card, monthly or yearly. From 10 people, the price per person drops automatically.",
      "Eliges cuántas personas lo usarán y pagas por persona, con tarjeta, mensual o anual. Desde 10 personas, el precio por persona baja automáticamente.",
      "Vous choisissez combien de personnes l'utiliseront et payez par personne, par carte, au mois ou à l'année. Dès 10 personnes, le prix par personne baisse automatiquement.",
      "Du wählst, wie viele Personen es nutzen, und zahlst pro Person per Karte, monatlich oder jährlich. Ab 10 Personen sinkt der Preis pro Person automatisch.",
      "Scegli quante persone lo useranno e paghi a persona, con carta, mensile o annuale. Da 10 persone, il prezzo a persona scende automaticamente.",
      "Вы выбираете, сколько человек будет пользоваться, и платите за каждого картой, помесячно или за год. От 10 человек цена за человека снижается автоматически.",
      "تختار عدد الأشخاص الذين سيستخدمونه وتدفع عن كل شخص بالبطاقة، شهريًا أو سنويًا. من 10 أشخاص ينخفض السعر للشخص تلقائيًا.",
      "您选择使用人数，按人用银行卡付款，按月或按年。10 人起，人均价格自动下调。",
      "利用する人数を選び、1人ごとにカードで月払いまたは年払いでお支払いください。10人以上になると、1人あたりの料金が自動的に下がります。",
    ],
    finalTexto: [
      "Choose how many people, pay by card and invite the team by link.",
      "Elige cuántas personas, paga con tarjeta e invita al equipo por enlace.",
      "Choisissez le nombre de personnes, payez par carte et invitez l'équipe par lien.",
      "Wähle die Anzahl der Personen, zahle per Karte und lade das Team per Link ein.",
      "Scegli quante persone, paga con carta e invita il team con un link.",
      "Выберите число людей, оплатите картой и пригласите команду по ссылке.",
      "اختر عدد الأشخاص، وادفع بالبطاقة، وادعُ الفريق عبر رابط.",
      "选择人数，用银行卡付款，再通过链接邀请团队。",
      "人数を選んでカードで支払い、リンクでチームを招待するだけです。",
    ],
  },
  landing: {
    "pricing.produtos.empresas.itens.4": ["Pay by card, in your currency", "Pago con tarjeta, en tu moneda", "Paiement par carte, dans votre devise", "Zahlung per Karte, in deiner Währung", "Pagamento con carta, nella tua valuta", "Оплата картой, в долларах США", "الدفع بالبطاقة، بعملتك", "银行卡付款，以您的货币", "カード払い、現地通貨"],
    "hero.trust.1": ["Pay by card", "Pago con tarjeta", "Paiement par carte", "Zahlung per Karte", "Pagamento con carta", "Оплата картой", "الدفع بالبطاقة", "银行卡付款", "カード払い"],
    "diff.cards.4.body": [
      "Priced in your currency, no FX surprises. Pay by card, right on the site.",
      "Precios en tu moneda, sin sorpresas de cambio. Paga con tarjeta, directamente en el sitio.",
      "Prix dans votre devise, sans surprise de change. Payez par carte, directement sur le site.",
      "Preise in deiner Währung, ohne Überraschungen beim Wechselkurs. Zahle per Karte, direkt auf der Website.",
      "Prezzi nella tua valuta, senza sorprese di cambio. Paga con carta, direttamente sul sito.",
      "Цены в долларах США. Оплата картой прямо на сайте.",
      "الأسعار بعملتك، بلا مفاجآت في سعر الصرف. ادفع بالبطاقة مباشرة على الموقع.",
      "以您的货币标价，没有汇率意外。直接在网站上用银行卡付款。",
      "現地通貨での価格表示で、為替の心配はありません。サイト上でそのままカード払いできます。",
    ],
    "table.rows.4": null,
    "pricing.tiers.2.items.6": [
      "Pay by card, in your currency, for as many people as you need",
      "Pago con tarjeta, en tu moneda, para todas las personas que necesites",
      "Paiement par carte, dans votre devise, pour autant de personnes que nécessaire",
      "Zahlung per Karte, in deiner Währung, für so viele Personen wie nötig",
      "Pagamento con carta, nella tua valuta, per tutte le persone che servono",
      "Оплата картой, в долларах США, на любое число людей",
      "الدفع بالبطاقة، بعملتك، لأي عدد من الأشخاص",
      "银行卡付款，以您的货币，人数不限",
      "カード払い、現地通貨で、必要な人数分",
    ],
    "pricing.compara.inclui.3": [
      "Card, in your currency, with a 7-day guarantee",
      "Tarjeta, en tu moneda, con 7 días de garantía",
      "Carte, dans votre devise, avec 7 jours de garantie",
      "Karte, in deiner Währung, mit 7 Tagen Garantie",
      "Carta, nella tua valuta, con 7 giorni di garanzia",
      "Карта, в долларах США, гарантия 7 дней",
      "بطاقة، بعملتك، مع ضمان 7 أيام",
      "银行卡，以您的货币，7 天保障",
      "カード払い、現地通貨、7日間保証つき",
    ],
    "faq.items.7.q": ["Can I pay in my currency?", "¿Puedo pagar en mi moneda?", "Puis-je payer dans ma devise ?", "Kann ich in meiner Währung zahlen?", "Posso pagare nella mia valuta?", "В какой валюте оплата?", "هل يمكنني الدفع بعملتي؟", "可以用我的货币付款吗？", "現地通貨で支払えますか？"],
    "faq.items.7.a": [
      "Yes. The price shows in your currency and you pay by credit card on Stripe's secure page, right from the site. Aura never sees or stores your card details.",
      "Sí. El precio aparece en tu moneda y pagas con tarjeta de crédito en la página segura de Stripe, desde el sitio. Aura nunca ve ni guarda los datos de tu tarjeta.",
      "Oui. Le prix s'affiche dans votre devise et vous payez par carte bancaire sur la page sécurisée de Stripe, depuis le site. Aura ne voit ni ne conserve les données de votre carte.",
      "Ja. Der Preis wird in deiner Währung angezeigt und du zahlst per Kreditkarte auf der sicheren Seite von Stripe, direkt von der Website aus. Aura sieht und speichert deine Kartendaten nie.",
      "Sì. Il prezzo appare nella tua valuta e paghi con carta di credito sulla pagina sicura di Stripe, direttamente dal sito. Aura non vede né conserva i dati della tua carta.",
      "Цены указаны в долларах США, оплата банковской картой на защищённой странице Stripe прямо с сайта. Aura не видит и не хранит данные вашей карты.",
      "نعم. يظهر السعر بعملتك وتدفع ببطاقة الائتمان على صفحة Stripe الآمنة مباشرة من الموقع. لا ترى Aura بيانات بطاقتك ولا تحفظها.",
      "可以。价格以您的货币显示，您在 Stripe 的安全页面上用信用卡付款，直接从网站进入。Aura 不会查看或保存您的银行卡信息。",
      "はい。価格は現地通貨で表示され、サイトから Stripe の安全なページでクレジットカード払いできます。Aura がカード情報を見たり保存したりすることはありません。",
    ],
    "final.title": ["Every top AI. One subscription.", "Todas las mejores IA. Una sola suscripción.", "Toutes les meilleures IA. Un seul abonnement.", "Alle Top-KIs. Ein einziges Abo.", "Tutte le migliori IA. Un solo abbonamento.", "Все лучшие ИИ. Одна подписка.", "كل أفضل أنظمة الذكاء الاصطناعي. اشتراك واحد.", "所有顶尖 AI，一份订阅。", "最高の AI をすべて。ひとつの契約で。"],
  },
  paginas: {
    "precos.meta.title": ["Aura pricing: plans in your currency, from R$ 0 | Aura", "Precios de Aura: planes en tu moneda, desde R$ 0 | Aura", "Tarifs Aura : forfaits dans votre devise, dès R$ 0 | Aura", "Aura Preise: Tarife in deiner Währung, ab R$ 0 | Aura", "Prezzi di Aura: piani nella tua valuta, da R$ 0 | Aura", "Цены Aura: тарифы в долларах США, от R$ 0 | Aura", "أسعار Aura: خطط بعملتك، من R$ 0 | Aura", "Aura 价格：以您的货币计价，R$ 0 起 | Aura", "Aura の料金：現地通貨のプラン、R$ 0 から | Aura"],
    "precos.meta.description": [
      "Aura plans: free to start, Pro at R$ 109.90 a month and Business at R$ 169.90 per person. Every AI in one subscription, in your currency, by card, with a 7-day guarantee.",
      "Planes de Aura: gratis para empezar, Pro a R$ 109.90 al mes y Business a R$ 169.90 por persona. Todas las IA en una suscripción, en tu moneda, con tarjeta y 7 días de garantía.",
      "Forfaits Aura : gratuit pour commencer, Pro à R$ 109.90 par mois et Business à R$ 169.90 par personne. Toutes les IA dans un abonnement, dans votre devise, par carte, avec 7 jours de garantie.",
      "Aura Tarife: kostenlos starten, Pro für R$ 109.90 im Monat und Business für R$ 169.90 pro Person. Alle KIs in einem Abo, in deiner Währung, per Karte, mit 7 Tagen Garantie.",
      "Piani Aura: gratis per iniziare, Pro a R$ 109.90 al mese e Business a R$ 169.90 a persona. Tutte le IA in un abbonamento, nella tua valuta, con carta e 7 giorni di garanzia.",
      "Тарифы Aura: бесплатно для начала, Pro за R$ 109.90 в месяц и Business за R$ 169.90 на человека. Все ИИ в одной подписке, в долларах США, оплата картой, гарантия 7 дней.",
      "خطط Aura: مجانية للبدء، Pro بسعر R$ 109.90 شهريًا وBusiness بسعر R$ 169.90 للشخص. كل أنظمة الذكاء الاصطناعي في اشتراك واحد، بعملتك، بالبطاقة، مع ضمان 7 أيام.",
      "Aura 套餐：免费开始，Pro 每月 R$ 109.90，Business 每人 R$ 169.90。所有 AI 一份订阅，以您的货币、银行卡付款，7 天保障。",
      "Aura のプラン：無料で開始、Pro は月額 R$ 109.90、Business は1人あたり R$ 169.90。すべての AI をひとつのサブスクで、現地通貨・カード払い、7日間保証つき。",
    ],
    "comparar.meta.description": [
      "Compare Aura with subscribing to each AI separately and with other aggregators: price in your currency, automatic model choice, X-ray and disagreement alert.",
      "Compara Aura con contratar cada IA por separado y con otros agregadores: precio en tu moneda, elección automática del modelo, Rayos X y alerta de divergencia.",
      "Comparez Aura avec un abonnement à chaque IA et avec d'autres agrégateurs : prix dans votre devise, choix automatique du modèle, rayons X et alerte de désaccord.",
      "Vergleiche Aura mit einzelnen KI-Abos und anderen Aggregatoren: Preis in deiner Währung, automatische Modellwahl, Röntgenblick und Warnung bei Widersprüchen.",
      "Confronta Aura con l'abbonamento a ogni IA separata e con altri aggregatori: prezzo nella tua valuta, scelta automatica del modello, raggi X e avviso di divergenza.",
      "Сравните Aura с отдельными подписками на каждый ИИ и с другими агрегаторами: цена в долларах США, автоматический выбор модели, рентген и предупреждение о расхождениях.",
      "قارن Aura بالاشتراك في كل نظام ذكاء اصطناعي على حدة وبالمجمّعات الأخرى: السعر بعملتك، واختيار النموذج تلقائيًا، والأشعة السينية، وتنبيه الاختلاف.",
      "将 Aura 与单独订阅每个 AI 以及其他聚合平台比较：以您的货币计价、自动选择模型、X 光与分歧提醒。",
      "Aura と、AI を個別に契約する場合や他のアグリゲーターを比較：現地通貨での価格、モデルの自動選択、X レイ、意見不一致アラート。",
    ],
    "comparar.sub": [
      "What changes when you swap several AI subscriptions for one that picks the right AI by itself.",
      "Qué cambia cuando cambias varias suscripciones de IA por una sola que elige la IA correcta por sí misma.",
      "Ce qui change quand vous remplacez plusieurs abonnements d'IA par un seul qui choisit lui-même la bonne IA.",
      "Was sich ändert, wenn du mehrere KI-Abos gegen eines tauschst, das selbst die richtige KI wählt.",
      "Cosa cambia quando sostituisci diversi abbonamenti di IA con uno solo che sceglie da sé l'IA giusta.",
      "Что меняется, если заменить несколько подписок на ИИ одной, которая сама выбирает нужный ИИ.",
      "ما الذي يتغير عندما تستبدل عدة اشتراكات ذكاء اصطناعي باشتراك واحد يختار الذكاء المناسب بنفسه.",
      "当您把多个 AI 订阅换成一个会自动选择合适 AI 的订阅时，会有什么不同。",
      "いくつもの AI サブスクを、最適な AI を自動で選んでくれるひとつに切り替えると、何が変わるのか。",
    ],
  },
  segmentos: {
    "advogados.provas.1.rotulo": ["subscription, paid by card", "suscripción, pago con tarjeta", "abonnement, payé par carte", "Abo, Zahlung per Karte", "abbonamento, pagato con carta", "подписка, оплата картой", "اشتراك، الدفع بالبطاقة", "订阅，银行卡付款", "サブスク、カード払い"],
    "estudantes.meta.description": [
      "Summaries, explanations, essay feedback and study plans with the world's best AIs in one subscription, in your currency. Aura picks the right AI for each subject.",
      "Resúmenes, explicaciones, corrección de redacciones y planes de estudio con las mejores IA del mundo en una sola suscripción, en tu moneda. Aura elige la IA correcta para cada materia.",
      "Résumés, explications, correction de rédactions et plans de révision avec les meilleures IA du monde dans un seul abonnement, dans votre devise. Aura choisit la bonne IA pour chaque matière.",
      "Zusammenfassungen, Erklärungen, Aufsatzkorrektur und Lernpläne mit den besten KIs der Welt in einem Abo, in deiner Währung. Aura wählt für jedes Fach die richtige KI.",
      "Riassunti, spiegazioni, correzione di temi e piani di studio con le migliori IA del mondo in un solo abbonamento, nella tua valuta. Aura sceglie l'IA giusta per ogni materia.",
      "Конспекты, объяснения, проверка сочинений и планы учёбы с лучшими ИИ мира в одной подписке, в долларах США. Aura выбирает нужный ИИ для каждого предмета.",
      "ملخصات وشروح وتصحيح مقالات وخطط مذاكرة مع أفضل أنظمة الذكاء الاصطناعي في العالم في اشتراك واحد، بعملتك. تختار Aura الذكاء المناسب لكل مادة.",
      "摘要、讲解、作文批改和学习计划，全球最好的 AI 一份订阅搞定，以您的货币计费。Aura 为每门科目选择合适的 AI。",
      "要約、解説、作文の添削、学習計画を、世界最高の AI でひとつのサブスクに。お支払いは現地通貨。Aura が科目ごとに最適な AI を選びます。",
    ],
    "estudantes.hero.sub": [
      "Aura picks the best AI to explain, summarize or correct, and shows when two AIs give different answers, so you don't memorize something wrong. Paid in your currency.",
      "Aura elige la mejor IA para explicar, resumir o corregir, y avisa cuando dos IA responden distinto, para que no memorices algo equivocado. Se paga en tu moneda.",
      "Aura choisit la meilleure IA pour expliquer, résumer ou corriger, et signale quand deux IA répondent différemment, pour que vous ne mémorisiez rien de faux. Payé dans votre devise.",
      "Aura wählt die beste KI zum Erklären, Zusammenfassen oder Korrigieren und zeigt, wenn zwei KIs Unterschiedliches sagen, damit du nichts Falsches lernst. Bezahlt in deiner Währung.",
      "Aura sceglie la migliore IA per spiegare, riassumere o correggere, e avvisa quando due IA rispondono in modo diverso, così non memorizzi qualcosa di sbagliato. Si paga nella tua valuta.",
      "Aura выбирает лучший ИИ, чтобы объяснить, сократить или исправить, и показывает, когда два ИИ отвечают по-разному, чтобы вы не запомнили ошибку. Оплата в долларах США.",
      "تختار Aura أفضل ذكاء اصطناعي للشرح أو التلخيص أو التصحيح، وتنبهك عندما يجيب نظامان بشكل مختلف، حتى لا تحفظ معلومة خاطئة. الدفع بعملتك.",
      "Aura 选择最适合讲解、总结或批改的 AI，并在两个 AI 答案不同时提醒你，避免记错。以您的货币付款。",
      "Aura は、説明、要約、添削に最適な AI を選び、二つの AI の答えが違うときはお知らせします。間違ったことを覚えずに済みます。お支払いは現地通貨です。",
    ],
    "estudantes.faq.0.a": [
      "No. The free plan doesn't ask for a payment method. To upgrade, you pay by card in your currency.",
      "No. El plan gratis no pide ningún medio de pago. Para pasar a un plan pago, pagas con tarjeta en tu moneda.",
      "Non. Le forfait gratuit ne demande aucun moyen de paiement. Pour passer à un forfait payant, vous payez par carte dans votre devise.",
      "Nein. Der kostenlose Tarif fragt nach keiner Zahlungsmethode. Für einen bezahlten Tarif zahlst du per Karte in deiner Währung.",
      "No. Il piano gratuito non chiede alcun metodo di pagamento. Per passare a un piano a pagamento paghi con carta nella tua valuta.",
      "Нет. Бесплатный тариф не требует способа оплаты. Для платного тарифа оплата картой в долларах США.",
      "لا. الخطة المجانية لا تطلب وسيلة دفع. للترقية تدفع بالبطاقة بعملتك.",
      "不需要。免费套餐不要求任何付款方式。升级时用银行卡以您的货币付款。",
      "いいえ。無料プランでは支払い方法は不要です。有料プランへはカードで現地通貨で支払えます。",
    ],
    "estudantes.provas.1.valor": ["{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}"],
    "estudantes.provas.1.rotulo": ["in your currency, by card", "en tu moneda, con tarjeta", "dans votre devise, par carte", "in deiner Währung, per Karte", "nella tua valuta, con carta", "в долларах США, картой", "بعملتك، بالبطاقة", "以您的货币，银行卡付款", "現地通貨、カード払い"],
    "estudantes.final.titulo": ["Study with the world's best AIs.", "Estudia con las mejores IA del mundo.", "Révisez avec les meilleures IA du monde.", "Lerne mit den besten KIs der Welt.", "Studia con le migliori IA del mondo.", "Учитесь с лучшими ИИ мира.", "ادرس مع أفضل أنظمة الذكاء الاصطناعي في العالم.", "用全球最好的 AI 学习。", "世界最高の AI で勉強しよう。"],
    "empresas.meta.description": [
      "Give your team GPT, Claude, Gemini, Grok, Llama and Mistral in one per-person subscription, in your currency, paid by card. Aura picks the best AI for each task and shows the cost of every answer.",
      "Dale a tu equipo GPT, Claude, Gemini, Grok, Llama y Mistral en una suscripción por persona, en tu moneda, pagada con tarjeta. Aura elige la mejor IA para cada tarea y muestra el costo de cada respuesta.",
      "Offrez à votre équipe GPT, Claude, Gemini, Grok, Llama et Mistral dans un abonnement par personne, dans votre devise, payé par carte. Aura choisit la meilleure IA pour chaque tâche et montre le coût de chaque réponse.",
      "Gib deinem Team GPT, Claude, Gemini, Grok, Llama und Mistral in einem Abo pro Person, in deiner Währung, per Karte bezahlt. Aura wählt für jede Aufgabe die beste KI und zeigt die Kosten jeder Antwort.",
      "Dai al tuo team GPT, Claude, Gemini, Grok, Llama e Mistral in un abbonamento a persona, nella tua valuta, pagato con carta. Aura sceglie la migliore IA per ogni attività e mostra il costo di ogni risposta.",
      "Дайте команде GPT, Claude, Gemini, Grok, Llama и Mistral в одной подписке на человека, в долларах США, с оплатой картой. Aura выбирает лучший ИИ для каждой задачи и показывает стоимость каждого ответа.",
      "امنح فريقك GPT وClaude وGemini وGrok وLlama وMistral في اشتراك لكل شخص، بعملتك، يُدفع بالبطاقة. تختار Aura أفضل ذكاء لكل مهمة وتعرض تكلفة كل إجابة.",
      "为团队提供 GPT、Claude、Gemini、Grok、Llama 和 Mistral，按人订阅，以您的货币、银行卡付款。Aura 为每项任务选择最佳 AI，并显示每个回答的成本。",
      "GPT、Claude、Gemini、Grok、Llama、Mistral を、1人あたりのサブスクでチームに。現地通貨、カード払い。Aura がタスクごとに最適な AI を選び、すべての回答のコストを表示します。",
    ],
    "empresas.hero.sub": [
      "Instead of each person paying for a different AI on their own card, the company subscribes to Aura: every AI, the best one picked for each task, in your currency, with transparent cost on every answer.",
      "En lugar de que cada persona pague una IA distinta con su propia tarjeta, la empresa contrata Aura: todas las IA, la mejor elegida para cada tarea, en tu moneda, con el costo claro de cada respuesta.",
      "Au lieu que chacun paie une IA différente avec sa propre carte, l'entreprise s'abonne à Aura : toutes les IA, la meilleure choisie pour chaque tâche, dans votre devise, avec un coût clair pour chaque réponse.",
      "Statt dass jede Person mit ihrer eigenen Karte eine andere KI bezahlt, abonniert das Unternehmen Aura: alle KIs, für jede Aufgabe die beste, in deiner Währung, mit klaren Kosten pro Antwort.",
      "Invece di far pagare a ognuno un'IA diversa con la propria carta, l'azienda si abbona ad Aura: tutte le IA, la migliore scelta per ogni attività, nella tua valuta, con il costo chiaro di ogni risposta.",
      "Вместо того чтобы каждый платил своей картой за разные ИИ, компания подписывается на Aura: все ИИ, лучший для каждой задачи, в долларах США, с понятной стоимостью каждого ответа.",
      "بدلًا من أن يدفع كل شخص ثمن ذكاء اصطناعي مختلف ببطاقته، تشترك الشركة في Aura: كل الأنظمة، والأفضل لكل مهمة، بعملتك، مع تكلفة واضحة لكل إجابة.",
      "与其让每个人用自己的卡为不同的 AI 付费，不如由公司订阅 Aura：所有 AI，每项任务自动选最佳，以您的货币计费，每个回答的成本一目了然。",
      "各自が自分のカードで別々の AI に払う代わりに、会社が Aura を契約します。すべての AI、タスクごとに選ばれる最適な AI、現地通貨で、回答ごとにコストも明確。",
    ],
    "empresas.provas.1.rotulo": ["priced in your currency, by card", "precios en tu moneda, con tarjeta", "prix dans votre devise, par carte", "Preise in deiner Währung, per Karte", "prezzi nella tua valuta, con carta", "цены в долларах США, оплата картой", "الأسعار بعملتك، بالبطاقة", "以您的货币标价，银行卡付款", "現地通貨で表示、カード払い"],
  },
  code: {
    "valorItens.3": [
      "Card, in your currency, with a 7-day guarantee",
      "Tarjeta, en tu moneda, con 7 días de garantía",
      "Carte, dans votre devise, avec 7 jours de garantie",
      "Karte, in deiner Währung, mit 7 Tagen Garantie",
      "Carta, nella tua valuta, con 7 giorni di garanzia",
      "Карта, в долларах США, гарантия 7 дней",
      "بطاقة، بعملتك، مع ضمان 7 أيام",
      "银行卡，以您的货币，7 天保障",
      "カード払い、現地通貨、7日間保証つき",
    ],
  },
  vitrine: {
    "topo.selos.1.grande": ["{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}", "{moeda}"],
    "topo.selos.1.pequeno": ["in your currency", "en tu moneda", "dans votre devise", "in deiner Währung", "nella tua valuta", "в долларах США", "بعملتك", "以您的货币", "現地通貨で"],
    "economize.nota": [
      "Approximate monthly price of each subscription in your currency, with local taxes where they apply. Prices may change; check the official sites. Usage limits differ between plans.",
      "Precio mensual aproximado de cada suscripción en tu moneda, con los impuestos locales cuando corresponden. Los precios pueden cambiar; consulta los sitios oficiales. Los límites de uso varían entre planes.",
      "Prix mensuel approximatif de chaque abonnement dans votre devise, taxes locales comprises le cas échéant. Les prix peuvent changer ; consultez les sites officiels. Les limites d'utilisation varient selon les forfaits.",
      "Ungefährer Monatspreis jedes Abos in deiner Währung, mit örtlichen Steuern, wo sie anfallen. Preise können sich ändern; schau auf den offiziellen Websites nach. Die Nutzungslimits unterscheiden sich je nach Tarif.",
      "Prezzo mensile indicativo di ogni abbonamento nella tua valuta, con le tasse locali dove previste. I prezzi possono cambiare; controlla i siti ufficiali. I limiti di utilizzo variano tra i piani.",
      "Примерная месячная цена каждой подписки в долларах США, с налогами, где они есть. Цены могут меняться; проверяйте на официальных сайтах. Лимиты использования различаются в зависимости от тарифа.",
      "السعر الشهري التقريبي لكل اشتراك بعملتك، مع الضرائب المحلية عند تطبيقها. قد تتغير الأسعار؛ راجع المواقع الرسمية. تختلف حدود الاستخدام بين الخطط.",
      "以美元价格换算的大致月费（ChatGPT、Claude 和 Gemini 未在中国大陆正式销售）。各公司价格可能变动，请以其官网为准。不同套餐的使用上限不同。",
      "各サブスクの月額の目安（現地通貨、該当する場合は税込み）。料金は変更される場合があります。公式サイトでご確認ください。利用上限はプランによって異なります。",
    ],
  },
};

/** Nota da comparação "assinando cada IA separado" (landing.calc.note) fora do português. */
const NOTA_MOEDA: Partial<Record<Lang, string>> = {
  "en": "Approximate monthly prices in your currency, with local taxes where they apply. Each company's prices may change; check their official sites. Usage limits differ between plans.",
  "es": "Precios mensuales aproximados en tu moneda, con los impuestos locales cuando corresponden. Los precios de cada empresa pueden cambiar; consulta sus sitios oficiales. Los límites de uso varían entre planes.",
  "fr": "Prix mensuels approximatifs dans votre devise, taxes locales comprises le cas échéant. Les prix de chaque entreprise peuvent changer ; consultez leurs sites officiels. Les limites d'utilisation varient selon les forfaits.",
  "de": "Ungefähre Monatspreise in deiner Währung, inklusive der örtlichen Steuern, wo sie anfallen. Die Preise der einzelnen Anbieter können sich ändern; schau auf deren offiziellen Websites nach. Die Nutzungslimits unterscheiden sich je nach Tarif.",
  "it": "Prezzi mensili indicativi nella tua valuta, con le tasse locali dove previste. I prezzi di ogni azienda possono cambiare; controlla i loro siti ufficiali. I limiti di utilizzo variano tra i piani.",
  "ru": "Примерные месячные цены в долларах США, с налогами, где они есть. Цены каждой компании могут меняться; проверяйте на их официальных сайтах. Лимиты использования различаются в зависимости от тарифа.",
  "ar": "أسعار شهرية تقريبية بعملتك، مع الضرائب المحلية عند تطبيقها. قد تتغير أسعار كل شركة؛ راجع مواقعها الرسمية. تختلف حدود الاستخدام بين الخطط.",
  "zh": "以美元价格换算的大致月费（ChatGPT、Claude 和 Gemini 未在中国大陆正式销售）。各公司价格可能变动，请以其官网为准。不同套餐的使用上限不同。",
  "ja": "お住まいの通貨での月額の目安です（該当する場合は現地の税込み）。各社の料金は変更される場合があります。公式サイトでご確認ください。利用上限はプランによって異なります。"
};

// ---------------------------------------------------------------- Valores em real dentro dos textos

/** Soma das IAs vendidas separado, na moeda (a âncora "R$ 621 separado"). */
const SEPARADO = ["gpt", "claude", "gemini", "grok", "bolt"];

function valorTexto(brl: number, moeda: Exclude<Moeda, "BRL">, lang: string): string {
  const cheio = (v: number, casas: number) => formatarMoeda(Math.round(v * 10 ** CASAS[moeda]), moeda, lang, casas);
  const inteiro = (v: number) => cheio(v, 0);
  if (Math.abs(brl - 100) < 0.01) return inteiro(precoConcorrente("gpt", moeda) ?? 20); // "cerca de R$ 100" = ChatGPT Plus
  if (Math.abs(brl - 149) < 0.01) return inteiro(precoConcorrente("bolt", moeda) ?? 25); // Bolt Pro
  if (Math.abs(brl - 621) < 0.01 || Math.abs(brl - 631) < 0.01) return inteiro(SEPARADO.reduce((s, id) => s + (precoConcorrente(id, moeda) ?? 0), 0));
  if (Math.abs(brl - 3.33) < 0.01) return cheio(converter(9990, moeda) / 10 ** CASAS[moeda] / 30, Math.min(2, CASAS[moeda])); // Pro anual por dia
  if (brl === 0) return formatarMoeda(0, moeda, lang, 0);
  if (brl < 1) {
    // custo de uma resposta (raio X): câmbio puro, com mais casas
    return cheio((brl / REAL_POR_DOLAR) * fatorDe(moeda), CASAS[moeda] === 0 ? 1 : 3);
  }
  return formatarMoeda(converter(Math.round(brl * 100), moeda), moeda, lang);
}

const DINHEIRO = /R\$\s?(\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{1,2})?)(?![\d])/g;
function numeroBr(t: string): number {
  const m = t.match(/^(.*?)[.,](\d{1,2})$/);
  return m ? Number(m[1].replace(/\D/g, "") + "." + m[2]) : Number(t.replace(/\D/g, ""));
}
function simbolo(moeda: Moeda, lang: string): string {
  return new Intl.NumberFormat(lang === "en" ? "en-US" : lang, { style: "currency", currency: moeda }).formatToParts(0).find((p) => p.type === "currency")?.value ?? moeda;
}

function trocarDinheiro(s: string, moeda: Exclude<Moeda, "BRL">, lang: string): string {
  if (!s.includes("R$")) return s;
  if (s.trim() === "R$") return simbolo(moeda, lang);
  return s.replace(DINHEIRO, (_, n: string) => valorTexto(numeroBr(n), moeda, lang));
}

// ---------------------------------------------------------------- Aplicação

const REMOVER = Symbol("remover");

/** Ajusta um bloco de textos (já traduzido) à moeda do idioma. Em português devolve o mesmo objeto. */
export function textosNaMoeda<T>(bloco: string, lang: Lang, textos: T): T {
  const moeda = moedaDe(lang);
  if (lang === "pt" || moeda === "BRL") return textos;
  const pos = ORDEM.indexOf(lang as Fora);
  const trocas = TEXTOS[bloco] ?? {};
  const removidos = Object.entries(trocas).filter(([, l]) => l === null).map(([c]) => c);
  const f = (s: string, caminho: string): string => {
    const l = trocas[caminho];
    const base = l ? l[pos].replace("{moeda}", moeda) : s;
    return trocarDinheiro(base, moeda, lang);
  };
  // Itens retirados ("table.rows.4": null): some o objeto inteiro naquela posição.
  const g = (v: unknown, caminho: string): unknown => {
    if (removidos.includes(caminho)) return REMOVER;
    if (typeof v === "string") return f(v, caminho);
    if (Array.isArray(v)) {
      const out: unknown[] = [];
      v.forEach((x, i) => {
        const r = g(x, caminho ? `${caminho}.${i}` : String(i));
        if (r !== REMOVER) out.push(r);
      });
      return out;
    }
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        const r = g(x, caminho ? `${caminho}.${k}` : k);
        if (r !== REMOVER) out[k] = r;
      }
      return out;
    }
    return v;
  };
  const out = g(textos, "") as T;
  // Comparação com as IAs vendidas separado: preço delas no país e a nota explicando.
  const calc = bloco === "landing" ? (out as { calc?: { items: { id: string; price: number }[]; note: string } }).calc : undefined;
  if (calc) {
    calc.items = calc.items.map((i) => ({ ...i, price: precoConcorrente(i.id, moeda) ?? i.price }));
    calc.note = NOTA_MOEDA[lang] ?? calc.note;
  }
  return out;
}

