import type { OrbitCase } from "@/components/ui/lightwell-case-orbit";

/**
 * Exemplos de sites para o carrossel da página do Aura Code. Cada cartão é um tipo de site com um pedido de exemplo
 * (o texto que a pessoa escreveria). Os números descrevem o que o próprio pedido pede, não resultados de clientes.
 * Fotos: Unsplash (licença Unsplash), baixadas em public/code/exemplos e marcadas como ilustrativas.
 */
type Base = { id: string; frame: string; ink: string; side: boolean; focus?: string };
type Texto = { tipo: string; titulo: string; pedido: string; s1: [string, string]; s2: [string, string]; monta: string; recursos: string };

const BASE: Base[] = [
  { id: "restaurante", frame: "#2563eb", ink: "#ffffff", side: false, focus: "50% 55%" },
  { id: "clinica", frame: "#38bdf8", ink: "#06213f", side: true },
  { id: "loja", frame: "#1d4ed8", ink: "#ffffff", side: false },
  { id: "advocacia", frame: "#0f1f4a", ink: "#dbeafe", side: true, focus: "50% 30%" },
  { id: "academia", frame: "#0ea5e9", ink: "#03203a", side: false },
  { id: "fotografia", frame: "#93c5fd", ink: "#0b1b45", side: true },
  { id: "evento", frame: "#3b82f6", ink: "#ffffff", side: false },
  { id: "imobiliaria", frame: "#60a5fa", ink: "#0b1b45", side: true },
  { id: "petshop", frame: "#1e40af", ink: "#e0f2fe", side: false, focus: "50% 40%" },
];

const PT: Texto[] = [
  { tipo: "Restaurante", titulo: "Cardápio online", pedido: "\"Crie o site da minha pizzaria com cardápio por categoria, fotos dos sabores, horário de funcionamento e um botão do WhatsApp para pedir.\"", s1: ["4", "seções na página"], s2: ["1", "botão de pedido"], monta: "Cardápio, galeria e contato", recursos: "WhatsApp · Mapa · Celular" },
  { tipo: "Clínica", titulo: "Agenda aberta", pedido: "\"Faça o site da clínica com os serviços, a equipe e um formulário de agendamento que salve os pedidos.\"", s1: ["3", "blocos de conteúdo"], s2: ["1", "formulário salvo"], monta: "Serviços, equipe e agendamento", recursos: "Aura Dados · Formulário" },
  { tipo: "Loja", titulo: "Vitrine da loja", pedido: "\"Monte uma vitrine com os produtos da minha loja, filtro por categoria e botão para comprar pelo WhatsApp.\"", s1: ["12", "produtos de exemplo"], s2: ["1", "filtro por categoria"], monta: "Catálogo e filtros", recursos: "Catálogo · WhatsApp" },
  { tipo: "Advocacia", titulo: "Escritório sério", pedido: "\"Crie a página do escritório com as áreas de atuação, perguntas frequentes e formulário de contato.\"", s1: ["5", "áreas de atuação"], s2: ["1", "formulário de contato"], monta: "Áreas, dúvidas e contato", recursos: "Formulário · Dúvidas" },
  { tipo: "Academia", titulo: "Aula experimental", pedido: "\"Faça a página da academia com os horários das aulas e um formulário para marcar a aula experimental.\"", s1: ["7", "dias de grade"], s2: ["1", "lista de inscritos"], monta: "Grade de aulas e inscrição", recursos: "Aura Dados · Celular" },
  { tipo: "Fotografia", titulo: "Portfólio", pedido: "\"Crie meu portfólio de fotógrafo com galeria em grade, página de pacotes e contato.\"", s1: ["3", "páginas"], s2: ["1", "galeria em grade"], monta: "Galeria, pacotes e contato", recursos: "Galeria · Formulário" },
  { tipo: "Evento", titulo: "Lista de espera", pedido: "\"Monte a página de lançamento do meu curso com contagem regressiva e uma lista de espera que guarde os e-mails.\"", s1: ["1", "contagem regressiva"], s2: ["1", "lista de espera"], monta: "Lançamento e captação", recursos: "Aura Dados · Animação" },
  { tipo: "Imobiliária", titulo: "Imóveis à venda", pedido: "\"Crie o site da imobiliária com os imóveis em cartões, filtro por bairro e botão para agendar visita.\"", s1: ["6", "imóveis de exemplo"], s2: ["1", "filtro por bairro"], monta: "Listagem e visitas", recursos: "Filtro · Formulário" },
  { tipo: "Pet shop", titulo: "Banho e tosa", pedido: "\"Faça o site do pet shop com os serviços e preços, fotos e um formulário para agendar banho e tosa.\"", s1: ["4", "serviços"], s2: ["1", "agenda de banho"], monta: "Serviços, preços e agenda", recursos: "Aura Dados · WhatsApp" },
];

const EN: Texto[] = [
  { tipo: "Restaurant", titulo: "Online menu", pedido: "\"Build my pizzeria's site with a menu by category, photos, opening hours and a WhatsApp button to order.\"", s1: ["4", "page sections"], s2: ["1", "order button"], monta: "Menu, gallery and contact", recursos: "WhatsApp · Map · Mobile" },
  { tipo: "Clinic", titulo: "Open schedule", pedido: "\"Make the clinic's site with services, the team and a booking form that saves requests.\"", s1: ["3", "content blocks"], s2: ["1", "saved form"], monta: "Services, team and booking", recursos: "Aura Data · Form" },
  { tipo: "Store", titulo: "Shop window", pedido: "\"Set up a showcase of my store's products, a category filter and a button to buy on WhatsApp.\"", s1: ["12", "sample products"], s2: ["1", "category filter"], monta: "Catalog and filters", recursos: "Catalog · WhatsApp" },
  { tipo: "Law firm", titulo: "Serious practice", pedido: "\"Create the firm's page with practice areas, FAQ and a contact form.\"", s1: ["5", "practice areas"], s2: ["1", "contact form"], monta: "Areas, FAQ and contact", recursos: "Form · FAQ" },
  { tipo: "Gym", titulo: "Trial class", pedido: "\"Make the gym's page with the class schedule and a form to book a trial class.\"", s1: ["7", "days of classes"], s2: ["1", "sign-up list"], monta: "Schedule and sign-up", recursos: "Aura Data · Mobile" },
  { tipo: "Photography", titulo: "Portfolio", pedido: "\"Build my photography portfolio with a grid gallery, a packages page and contact.\"", s1: ["3", "pages"], s2: ["1", "grid gallery"], monta: "Gallery, packages and contact", recursos: "Gallery · Form" },
  { tipo: "Event", titulo: "Waiting list", pedido: "\"Make my course launch page with a countdown and a waiting list that stores emails.\"", s1: ["1", "countdown"], s2: ["1", "waiting list"], monta: "Launch and capture", recursos: "Aura Data · Animation" },
  { tipo: "Real estate", titulo: "Homes for sale", pedido: "\"Create the agency's site with listings in cards, a neighborhood filter and a button to book a visit.\"", s1: ["6", "sample listings"], s2: ["1", "neighborhood filter"], monta: "Listings and visits", recursos: "Filter · Form" },
  { tipo: "Pet shop", titulo: "Grooming", pedido: "\"Make the pet shop's site with services and prices, photos and a form to book grooming.\"", s1: ["4", "services"], s2: ["1", "grooming booking"], monta: "Services, prices and booking", recursos: "Aura Data · WhatsApp" },
];

/** `trad` traduz os textos em inglês para os outros idiomas (lib/i18n/frases). */
export function exemplosCode(lang: "pt" | "en", trad: <T>(x: T) => T = (x) => x): OrbitCase[] {
  const t = lang === "pt" ? PT : trad(EN);
  const ex = lang === "pt" ? "Exemplo" : trad("Example");
  const ilustr = lang === "pt" ? "Foto ilustrativa" : trad("Illustrative photo");
  return BASE.map((b, i) => ({
    client: t[i].tipo,
    head: t[i].titulo,
    line: `${ex} ${String(i + 1).padStart(2, "0")} · ${t[i].titulo}`,
    desc: t[i].pedido,
    stat1: t[i].s1,
    stat2: t[i].s2,
    role: t[i].monta,
    channels: t[i].recursos,
    year: ilustr,
    frame: b.frame,
    from: b.frame,
    to: "#0b1b45",
    ink: b.ink,
    hot: "#7dd3fc",
    kind: "disc",
    side: b.side,
    image: `/code/exemplos/${b.id}.jpg`,
    focus: b.focus,
  }));
}

export const ROTULOS_ORBITA = {
  pt: { regiao: "Exemplos de sites", marca: "Aura Code", marcaSub: "Exemplos do que dá para criar", indice: "Ver exemplo", cta: "Criar o meu", ver: "Ver", dica: "Arraste ou use as setas · clique num cartão para abrir", caso: "Exemplo", papel: "A Aura monta", canais: "Recursos", fechar: "Fechar exemplo", anterior: "Exemplo anterior", proximo: "Próximo exemplo", irPara: "Ir para", abrir: "abrir exemplo" },
  en: { regiao: "Site examples", marca: "Aura Code", marcaSub: "Examples of what you can build", indice: "See example", cta: "Build mine", ver: "View", dica: "Drag or use the arrows · click a card to open", caso: "Example", papel: "Aura builds", canais: "Features", fechar: "Close example", anterior: "Previous example", proximo: "Next example", irPara: "Go to", abrir: "open example" },
};
