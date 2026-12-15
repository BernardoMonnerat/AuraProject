import type { Lang } from "./idiomas";

/**
 * Textos da versão de Natal, nos 10 idiomas do site. Os preços entram em {de} e {por} (lib/natal.ts).
 * Os presentes são pedidos de verdade: o botão abre a conversa com o pedido escrito, para a pessoa completar e enviar.
 */
export interface NatalTexto {
  faixa: { nome: string; oferta: string; ate: string; botao: string; parar: string; voltar: string };
  titulo: [string, string];
  globo: { dica: string; faixa: string; rotulo: string };
  /** Nome do botão escondido que joga o gorro do logo para o alto. */
  gorro: string;
  presentes: { rotulo: string; titulo: [string, string]; sub: string; abrir: string; usar: string; itens: { nome: string; pedido: string }[] };
}

export const NATAL_TEXTO: Record<string, NatalTexto> = {
  pt: {
    faixa: { nome: "Natal da Aura", oferta: "Aura Pro de {de} por {por} ao mês", ate: "até {data}", botao: "Ver ofertas", parar: "Parar a neve", voltar: "Voltar a neve" },
    titulo: ["As melhores IAs do mundo", "embrulhadas para o Natal."],
    globo: { dica: "Chacoalhe o globo para sortear um presente", faixa: "FELIZ NATAL", rotulo: "Globo de neve. Arraste para girar; aperte Espaço ou Enter para chacoalhar e sortear um presente." },
    gorro: "Jogar o gorro para o alto",
    presentes: {
      rotulo: "Fim de ano com a Aura", titulo: ["Abra um presente.", "A Aura faz o resto."], sub: "Cada caixa guarda um pedido pronto. Abra, complete os colchetes e envie.", abrir: "Abrir", usar: "Usar este pedido",
      itens: [
        { nome: "Mensagem para os clientes", pedido: "Escreva uma mensagem de fim de ano para os meus clientes no WhatsApp: calorosa, curta e sem clichê. Minha empresa faz [o que você faz]." },
        { nome: "Ceia sem sufoco", pedido: "Monte a ceia de Natal para [12] pessoas gastando até [R$ 500]: cardápio, lista de compras e o que fazer em cada dia." },
        { nome: "Amigo secreto", pedido: "Me dê 10 ideias de presente de amigo secreto até [R$ 80] para uma pessoa que gosta de [gostos]." },
        { nome: "Campanha da loja", pedido: "Crie a campanha de Natal da minha loja de [produto]: 5 posts com legenda, de hoje até o dia 31." },
        { nome: "Viagem do feriado", pedido: "Monte um roteiro de [4] dias entre o Natal e o Ano-Novo em [cidade], para [2] pessoas, com gasto por dia." },
        { nome: "Metas de 2027", pedido: "Me ajude a fazer o balanço do ano: faça 5 perguntas, uma por vez, e no fim monte 3 metas para 2027." },
      ],
    },
  },
  en: {
    faixa: { nome: "Aura Christmas", oferta: "Aura Pro was {de}, now {por} a month", ate: "until {data}", botao: "See offers", parar: "Stop the snow", voltar: "Bring back the snow" },
    titulo: ["The best AIs in the world,", "wrapped for Christmas."],
    globo: { dica: "Shake the globe to draw a present", faixa: "MERRY CHRISTMAS", rotulo: "Snow globe. Drag to turn it; press Space or Enter to shake it and draw a present." },
    gorro: "Toss the hat",
    presentes: {
      rotulo: "Year-end with Aura", titulo: ["Open a present.", "Aura does the rest."], sub: "Each box holds a ready-made request. Open it, fill in the brackets and send.", abrir: "Open", usar: "Use this request",
      itens: [
        { nome: "Message to customers", pedido: "Write a year-end message to my customers on WhatsApp: warm, short and free of clichés. My company does [what you do]." },
        { nome: "Stress-free dinner", pedido: "Plan Christmas dinner for [12] people on a budget of [amount]: menu, shopping list and what to do each day." },
        { nome: "Secret Santa", pedido: "Give me 10 Secret Santa gift ideas up to [amount] for someone who likes [tastes]." },
        { nome: "Store campaign", pedido: "Create the Christmas campaign for my [product] store: 5 posts with captions, from today to the 31st." },
        { nome: "Holiday trip", pedido: "Plan a [4]-day trip between Christmas and New Year in [city] for [2] people, with a daily budget." },
        { nome: "Goals for 2027", pedido: "Help me review my year: ask 5 questions, one at a time, then set 3 goals for 2027." },
      ],
    },
  },
  es: {
    faixa: { nome: "Navidad de Aura", oferta: "Aura Pro de {de} a {por} al mes", ate: "hasta el {data}", botao: "Ver ofertas", parar: "Parar la nieve", voltar: "Volver a nevar" },
    titulo: ["Las mejores IA del mundo,", "envueltas para Navidad."],
    globo: { dica: "Agita el globo para sacar un regalo", faixa: "FELIZ NAVIDAD", rotulo: "Bola de nieve. Arrastra para girarla; pulsa Espacio o Enter para agitarla y sacar un regalo." },
    gorro: "Lanzar el gorro",
    presentes: {
      rotulo: "Fin de año con Aura", titulo: ["Abre un regalo.", "Aura hace el resto."], sub: "Cada caja guarda un pedido listo. Ábrela, completa los corchetes y envía.", abrir: "Abrir", usar: "Usar este pedido",
      itens: [
        { nome: "Mensaje a los clientes", pedido: "Escribe un mensaje de fin de año para mis clientes por WhatsApp: cálido, corto y sin clichés. Mi empresa hace [lo que haces]." },
        { nome: "Cena sin estrés", pedido: "Organiza la cena de Navidad para [12] personas gastando hasta [importe]: menú, lista de compras y qué hacer cada día." },
        { nome: "Amigo invisible", pedido: "Dame 10 ideas de regalo de amigo invisible de hasta [importe] para alguien a quien le gusta [gustos]." },
        { nome: "Campaña de la tienda", pedido: "Crea la campaña de Navidad de mi tienda de [producto]: 5 publicaciones con texto, desde hoy hasta el día 31." },
        { nome: "Viaje de las fiestas", pedido: "Prepara un itinerario de [4] días entre Navidad y Año Nuevo en [ciudad] para [2] personas, con gasto por día." },
        { nome: "Metas de 2027", pedido: "Ayúdame a hacer balance del año: haz 5 preguntas, una por una, y al final define 3 metas para 2027." },
      ],
    },
  },
  fr: {
    faixa: { nome: "Noël d'Aura", oferta: "Aura Pro passe de {de} à {por} par mois", ate: "jusqu'au {data}", botao: "Voir les offres", parar: "Arrêter la neige", voltar: "Remettre la neige" },
    titulo: ["Les meilleures IA du monde,", "emballées pour Noël."],
    globo: { dica: "Secouez la boule pour tirer un cadeau", faixa: "JOYEUX NOËL", rotulo: "Boule à neige. Faites glisser pour la tourner ; appuyez sur Espace ou Entrée pour la secouer et tirer un cadeau." },
    gorro: "Lancer le bonnet",
    presentes: {
      rotulo: "La fin d'année avec Aura", titulo: ["Ouvrez un cadeau.", "Aura fait le reste."], sub: "Chaque boîte contient une demande prête. Ouvrez-la, complétez les crochets et envoyez.", abrir: "Ouvrir", usar: "Utiliser cette demande",
      itens: [
        { nome: "Message aux clients", pedido: "Écris un message de fin d'année pour mes clients sur WhatsApp : chaleureux, court et sans cliché. Mon entreprise fait [votre activité]." },
        { nome: "Réveillon sans stress", pedido: "Organise le repas de Noël pour [12] personnes avec un budget de [montant] : menu, liste de courses et quoi faire chaque jour." },
        { nome: "Père Noël secret", pedido: "Donne-moi 10 idées de cadeau de Père Noël secret jusqu'à [montant] pour une personne qui aime [goûts]." },
        { nome: "Campagne de la boutique", pedido: "Crée la campagne de Noël de ma boutique de [produit] : 5 publications avec légende, d'aujourd'hui au 31." },
        { nome: "Voyage des fêtes", pedido: "Prépare un itinéraire de [4] jours entre Noël et le Nouvel An à [ville] pour [2] personnes, avec un budget par jour." },
        { nome: "Objectifs 2027", pedido: "Aide-moi à faire le bilan de l'année : pose 5 questions, une par une, puis fixe 3 objectifs pour 2027." },
      ],
    },
  },
  de: {
    faixa: { nome: "Aura-Weihnachten", oferta: "Aura Pro statt {de} jetzt {por} im Monat", ate: "bis {data}", botao: "Angebote ansehen", parar: "Schnee anhalten", voltar: "Schnee wieder an" },
    titulo: ["Die besten KIs der Welt,", "für Weihnachten verpackt."],
    globo: { dica: "Schüttle die Kugel und zieh ein Geschenk", faixa: "FROHES FEST", rotulo: "Schneekugel. Ziehen zum Drehen; Leertaste oder Enter zum Schütteln und Ziehen eines Geschenks." },
    gorro: "Mütze hochwerfen",
    presentes: {
      rotulo: "Jahresende mit Aura", titulo: ["Öffne ein Geschenk.", "Aura macht den Rest."], sub: "In jeder Schachtel steckt eine fertige Anfrage. Öffnen, Klammern ausfüllen, senden.", abrir: "Öffnen", usar: "Diese Anfrage nutzen",
      itens: [
        { nome: "Nachricht an Kunden", pedido: "Schreibe eine Nachricht zum Jahresende an meine Kunden auf WhatsApp: herzlich, kurz und ohne Floskeln. Meine Firma macht [deine Tätigkeit]." },
        { nome: "Festessen ohne Stress", pedido: "Plane das Weihnachtsessen für [12] Personen mit einem Budget von [Betrag]: Menü, Einkaufsliste und was an welchem Tag zu tun ist." },
        { nome: "Wichteln", pedido: "Gib mir 10 Wichtelgeschenk-Ideen bis [Betrag] für jemanden, der [Vorlieben] mag." },
        { nome: "Kampagne für den Laden", pedido: "Erstelle die Weihnachtskampagne für meinen [Produkt]-Laden: 5 Beiträge mit Text, von heute bis zum 31." },
        { nome: "Reise zwischen den Jahren", pedido: "Plane [4] Tage zwischen Weihnachten und Neujahr in [Stadt] für [2] Personen, mit Tagesbudget." },
        { nome: "Ziele für 2027", pedido: "Hilf mir, mein Jahr auszuwerten: stelle 5 Fragen, eine nach der anderen, und formuliere dann 3 Ziele für 2027." },
      ],
    },
  },
  it: {
    faixa: { nome: "Natale di Aura", oferta: "Aura Pro da {de} a {por} al mese", ate: "fino al {data}", botao: "Vedi le offerte", parar: "Ferma la neve", voltar: "Fai tornare la neve" },
    titulo: ["Le migliori IA del mondo,", "incartate per Natale."],
    globo: { dica: "Scuoti la palla per estrarre un regalo", faixa: "BUON NATALE", rotulo: "Palla di neve. Trascina per girarla; premi Spazio o Invio per scuoterla ed estrarre un regalo." },
    gorro: "Lancia il cappello",
    presentes: {
      rotulo: "Fine anno con Aura", titulo: ["Apri un regalo.", "Aura fa il resto."], sub: "Ogni scatola contiene una richiesta pronta. Aprila, completa le parentesi e invia.", abrir: "Apri", usar: "Usa questa richiesta",
      itens: [
        { nome: "Messaggio ai clienti", pedido: "Scrivi un messaggio di fine anno per i miei clienti su WhatsApp: caloroso, breve e senza frasi fatte. La mia azienda fa [la tua attività]." },
        { nome: "Cenone senza stress", pedido: "Organizza il cenone di Natale per [12] persone spendendo fino a [importo]: menù, lista della spesa e cosa fare ogni giorno." },
        { nome: "Babbo Natale segreto", pedido: "Dammi 10 idee regalo per il Babbo Natale segreto fino a [importo] per una persona che ama [gusti]." },
        { nome: "Campagna del negozio", pedido: "Crea la campagna di Natale del mio negozio di [prodotto]: 5 post con didascalia, da oggi al 31." },
        { nome: "Viaggio delle feste", pedido: "Prepara un itinerario di [4] giorni tra Natale e Capodanno a [città] per [2] persone, con la spesa al giorno." },
        { nome: "Obiettivi 2027", pedido: "Aiutami a fare il bilancio dell'anno: fai 5 domande, una alla volta, e alla fine definisci 3 obiettivi per il 2027." },
      ],
    },
  },
  ru: {
    faixa: { nome: "Рождество с Aura", oferta: "Aura Pro: было {de}, стало {por} в месяц", ate: "до {data}", botao: "Смотреть цены", parar: "Остановить снег", voltar: "Вернуть снег" },
    titulo: ["Лучшие ИИ мира", "в праздничной упаковке."],
    globo: { dica: "Встряхните шар и вытяните подарок", faixa: "С РОЖДЕСТВОМ", rotulo: "Снежный шар. Потяните, чтобы повернуть; нажмите пробел или Enter, чтобы встряхнуть и вытянуть подарок." },
    gorro: "Подбросить колпак",
    presentes: {
      rotulo: "Конец года с Aura", titulo: ["Откройте подарок.", "Остальное сделает Aura."], sub: "В каждой коробке готовый запрос. Откройте, заполните скобки и отправьте.", abrir: "Открыть", usar: "Взять этот запрос",
      itens: [
        { nome: "Письмо клиентам", pedido: "Напиши поздравление с праздниками для моих клиентов в WhatsApp: тёплое, короткое и без штампов. Моя компания делает [чем вы занимаетесь]." },
        { nome: "Ужин без суеты", pedido: "Спланируй праздничный ужин на [12] человек с бюджетом [сумма]: меню, список покупок и что делать в какой день." },
        { nome: "Тайный Санта", pedido: "Предложи 10 идей подарка для Тайного Санты до [сумма] для человека, который любит [интересы]." },
        { nome: "Акция магазина", pedido: "Составь праздничную кампанию для моего магазина [товар]: 5 публикаций с текстом, с сегодняшнего дня до 31-го." },
        { nome: "Поездка на праздники", pedido: "Составь маршрут на [4] дня между Рождеством и Новым годом в [город] для [2] человек, с расходами по дням." },
        { nome: "Цели на 2027", pedido: "Помоги подвести итоги года: задай 5 вопросов по одному, а в конце сформулируй 3 цели на 2027 год." },
      ],
    },
  },
  ar: {
    faixa: { nome: "عيد الميلاد مع Aura", oferta: "Aura Pro من {de} إلى {por} شهريًا", ate: "حتى {data}", botao: "شاهد العروض", parar: "إيقاف الثلج", voltar: "إعادة الثلج" },
    titulo: ["أفضل نماذج الذكاء في العالم", "مغلّفة لعيد الميلاد."],
    globo: { dica: "هزّ الكرة لتسحب هدية", faixa: "AURA 2026", rotulo: "كرة ثلجية. اسحب لتدويرها، واضغط المسافة أو Enter لهزّها وسحب هدية." },
    gorro: "ارمِ القبعة",
    presentes: {
      rotulo: "نهاية العام مع Aura", titulo: ["افتح هدية.", "وAura تكمل الباقي."], sub: "في كل علبة طلب جاهز. افتحها، أكمل ما بين الأقواس ثم أرسل.", abrir: "افتح", usar: "استخدم هذا الطلب",
      itens: [
        { nome: "رسالة للعملاء", pedido: "اكتب رسالة نهاية العام لعملائي على واتساب: دافئة وقصيرة وبلا عبارات مكررة. شركتي تعمل في [مجال عملك]." },
        { nome: "عشاء بلا توتر", pedido: "خطط لعشاء العيد لـ [12] شخصًا بميزانية [المبلغ]: القائمة ولائحة المشتريات وما يجب فعله كل يوم." },
        { nome: "الهدية السرية", pedido: "أعطني 10 أفكار لهدية سرية حتى [المبلغ] لشخص يحب [اهتماماته]." },
        { nome: "حملة المتجر", pedido: "أنشئ حملة العيد لمتجري لبيع [المنتج]: 5 منشورات مع نصوصها من اليوم حتى 31." },
        { nome: "رحلة العطلة", pedido: "ضع برنامج رحلة من [4] أيام بين عيد الميلاد ورأس السنة في [المدينة] لـ [2] أشخاص مع المصروف اليومي." },
        { nome: "أهداف 2027", pedido: "ساعدني في مراجعة عامي: اطرح 5 أسئلة واحدًا تلو الآخر، ثم ضع 3 أهداف لعام 2027." },
      ],
    },
  },
  zh: {
    faixa: { nome: "Aura 圣诞季", oferta: "Aura Pro 每月原价 {de}，现价 {por}", ate: "截至 {data}", botao: "查看优惠", parar: "停止下雪", voltar: "恢复下雪" },
    titulo: ["全球顶尖的 AI，", "为圣诞包装好了。"],
    globo: { dica: "摇一摇水晶球，抽一份礼物", faixa: "圣诞快乐", rotulo: "雪花水晶球。拖动可旋转；按空格或回车可摇晃并抽取礼物。" },
    gorro: "抛起圣诞帽",
    presentes: {
      rotulo: "与 Aura 一起过年末", titulo: ["打开一份礼物。", "剩下的交给 Aura。"], sub: "每个盒子里都有一条写好的请求。打开，补全方括号，然后发送。", abrir: "打开", usar: "使用这条请求",
      itens: [
        { nome: "给客户的祝福", pedido: "为我的客户写一条 WhatsApp 年末祝福：温暖、简短、不落俗套。我的公司从事[你的业务]。" },
        { nome: "轻松的圣诞晚餐", pedido: "为[12]人安排圣诞晚餐，预算[金额]：菜单、购物清单，以及每天要做的事。" },
        { nome: "神秘圣诞礼物", pedido: "给我 10 个不超过[金额]的神秘圣诞礼物点子，对方喜欢[爱好]。" },
        { nome: "店铺活动", pedido: "为我的[产品]店铺制作圣诞活动：从今天到 31 日，共 5 条带文案的帖子。" },
        { nome: "假期旅行", pedido: "为[2]人安排圣诞到新年之间在[城市]的[4]天行程，并列出每天花费。" },
        { nome: "2027 年目标", pedido: "帮我回顾这一年：一次问一个问题，共 5 个，最后制定 3 个 2027 年目标。" },
      ],
    },
  },
  ja: {
    faixa: { nome: "Auraのクリスマス", oferta: "Aura Proが月額{de}から{por}に", ate: "{data}まで", botao: "特典を見る", parar: "雪を止める", voltar: "雪を降らせる" },
    titulo: ["世界最高のAIを、", "クリスマスの贈りものに。"],
    globo: { dica: "スノードームを振ってプレゼントを引こう", faixa: "MERRY CHRISTMAS", rotulo: "スノードーム。ドラッグで回転、スペースかEnterで振ってプレゼントを引きます。" },
    gorro: "帽子を投げる",
    presentes: {
      rotulo: "Auraと迎える年末", titulo: ["プレゼントを開けよう。", "あとはAuraにおまかせ。"], sub: "箱の中には、すぐ使える依頼文が入っています。開けて、カッコを埋めて、送るだけ。", abrir: "開ける", usar: "この依頼を使う",
      itens: [
        { nome: "お客様へのメッセージ", pedido: "お客様にWhatsAppで送る年末のメッセージを書いてください。温かく、短く、ありきたりでない文章で。私の会社は[事業内容]です。" },
        { nome: "あわてない夕食", pedido: "[12]人分のクリスマスディナーを予算[金額]で計画してください。献立、買い物リスト、日ごとの準備も。" },
        { nome: "プレゼント交換", pedido: "[好きなもの]が好きな人に贈る、[金額]以内のプレゼント交換のアイデアを10個ください。" },
        { nome: "お店のキャンペーン", pedido: "[商品]のお店のクリスマスキャンペーンを作ってください。今日から31日まで、文章付きの投稿を5本。" },
        { nome: "年末年始の旅行", pedido: "クリスマスから新年の間に、[都市]で過ごす[2]人[4]日間の旅程を、1日ごとの費用付きで作ってください。" },
        { nome: "2027年の目標", pedido: "今年のふりかえりを手伝ってください。質問を1つずつ、全部で5つして、最後に2027年の目標を3つ立ててください。" },
      ],
    },
  },
};

export const natalTexto = (lang: Lang | string): NatalTexto => NATAL_TEXTO[lang] ?? NATAL_TEXTO.en;
