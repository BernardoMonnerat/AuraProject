/**
 * Modelos prontos por ramo do Aura Studio. "completo" preenche o objetivo do vídeo completo (a Aura monta as cenas);
 * "clipe" preenche o pedido de um clipe na ocasião indicada. Para mostrar um vídeo de exemplo em cada modelo,
 * basta preencher `exemplo` com o endereço de um vídeo gerado no próprio Studio.
 */
import type { OcasiaoId } from "./studio";

type Bi = { pt: string; en: string };
export type ModeloPronto = { id: string; titulo: Bi; tipo: "completo" | "clipe"; ocasiao?: OcasiaoId; texto: Bi; exemplo?: string };
export type Ramo = { id: string; nome: Bi; icone: "utensils" | "shirt" | "home" | "stethoscope" | "dumbbell" | "scissors" | "sun" | "paw" | "graduation"; modelos: ModeloPronto[] };

export const RAMOS: Ramo[] = [
  {
    id: "restaurante", nome: { pt: "Restaurante e delivery", en: "Restaurant & delivery" }, icone: "utensils",
    modelos: [
      { id: "prato-do-dia", tipo: "completo", titulo: { pt: "Prato do dia", en: "Dish of the day" }, texto: { pt: "Vídeo para Reels mostrando o prato do dia do meu restaurante: ingredientes frescos, preparo na chapa, prato servido fumegando e chamada para pedir pelo WhatsApp", en: "Reels video showing my restaurant's dish of the day: fresh ingredients, cooking on the grill, the plate served steaming and a call to order on WhatsApp" } },
      { id: "close-comida", tipo: "clipe", ocasiao: "produto", titulo: { pt: "Close do prato (com foto)", en: "Dish close-up (with photo)" }, texto: { pt: "O prato gira devagar, vapor subindo, luz quente de restaurante, fundo desfocado", en: "The dish slowly rotates, steam rising, warm restaurant light, blurred background" } },
    ],
  },
  {
    id: "moda", nome: { pt: "Loja de roupa", en: "Clothing store" }, icone: "shirt",
    modelos: [
      { id: "colecao", tipo: "completo", titulo: { pt: "Coleção nova", en: "New collection" }, texto: { pt: "Lançamento da coleção nova da minha loja de roupas: modelo andando na rua, detalhes do tecido, vitrine da loja e chamada para conhecer a loja", en: "Launch of my clothing store's new collection: model walking down the street, fabric details, store window and a call to visit" } },
      { id: "look", tipo: "clipe", ocasiao: "reels", titulo: { pt: "Look em movimento", en: "Outfit in motion" }, texto: { pt: "Mulher girando com um vestido leve num fim de tarde, tecido balançando, câmera lenta", en: "Woman spinning in a light dress at sunset, fabric flowing, slow motion" } },
    ],
  },
  {
    id: "imoveis", nome: { pt: "Imobiliária", en: "Real estate" }, icone: "home",
    modelos: [
      { id: "tour", tipo: "completo", titulo: { pt: "Tour do imóvel", en: "Property tour" }, texto: { pt: "Tour de um apartamento à venda: fachada, sala iluminada, cozinha, varanda com vista e chamada para agendar visita", en: "Tour of an apartment for sale: facade, bright living room, kitchen, balcony with a view and a call to book a visit" } },
      { id: "drone", tipo: "clipe", ocasiao: "cinema", titulo: { pt: "Vista aérea", en: "Aerial view" }, texto: { pt: "Drone se aproximando devagar de um condomínio com piscina ao pôr do sol", en: "Drone slowly approaching a condo with a pool at sunset" } },
    ],
  },
  {
    id: "saude", nome: { pt: "Clínica e saúde", en: "Clinic & health" }, icone: "stethoscope",
    modelos: [
      { id: "clinica", tipo: "completo", titulo: { pt: "Conheça a clínica", en: "Meet the clinic" }, texto: { pt: "Apresentação da minha clínica: recepção acolhedora, consultório moderno, profissional atendendo com cuidado e chamada para agendar", en: "Presentation of my clinic: welcoming reception, modern office, caring professional and a call to book" } },
      { id: "dica", tipo: "clipe", ocasiao: "fala", titulo: { pt: "Dica falada", en: "Spoken tip" }, texto: { pt: "Profissional de jaleco num consultório claro olha para a câmera e diz: \"Uma dica rápida para cuidar da sua saúde hoje\"", en: "Professional in a white coat in a bright office looks at the camera and says: \"A quick tip to take care of your health today\"" } },
    ],
  },
  {
    id: "academia", nome: { pt: "Academia e esporte", en: "Gym & sports" }, icone: "dumbbell",
    modelos: [
      { id: "matricula", tipo: "completo", titulo: { pt: "Campanha de matrícula", en: "Sign-up campaign" }, texto: { pt: "Campanha de matrícula da minha academia: treino intenso, aula em grupo animada, aluno comemorando resultado e chamada para aula experimental", en: "My gym's sign-up campaign: intense workout, lively group class, member celebrating results and a call for a free trial class" } },
      { id: "treino", tipo: "clipe", ocasiao: "reels", titulo: { pt: "Treino em ação", en: "Workout in action" }, texto: { pt: "Pessoa levantando peso com energia, suor, luz dramática de academia, câmera girando", en: "Person lifting weights with energy, sweat, dramatic gym light, orbiting camera" } },
    ],
  },
  {
    id: "beleza", nome: { pt: "Salão e beleza", en: "Salon & beauty" }, icone: "scissors",
    modelos: [
      { id: "antes-depois", tipo: "completo", titulo: { pt: "Transformação", en: "Makeover" }, texto: { pt: "Vídeo de transformação no meu salão: cliente chegando, cabelo sendo cortado e escovado, resultado final no espelho e chamada para agendar", en: "Makeover video at my salon: client arriving, hair being cut and styled, final result in the mirror and a call to book" } },
      { id: "produto-beleza", tipo: "clipe", ocasiao: "produto", titulo: { pt: "Produto em destaque (com foto)", en: "Featured product (with photo)" }, texto: { pt: "O frasco gira sobre uma superfície de mármore, gotas de água, luz suave de estúdio", en: "The bottle rotates on a marble surface, water drops, soft studio light" } },
    ],
  },
  {
    id: "energia", nome: { pt: "Energia solar", en: "Solar energy" }, icone: "sun",
    modelos: [
      { id: "economia", tipo: "completo", titulo: { pt: "Economia na conta de luz", en: "Lower power bill" }, texto: { pt: "Vídeo mostrando como a energia solar reduz a conta de luz: família preocupada com a conta, instalação de painéis no telhado, casa iluminada à noite e chamada para simular a economia", en: "Video showing how solar energy cuts the power bill: family worried about the bill, panels installed on the roof, house lit at night and a call to simulate savings" } },
      { id: "paineis", tipo: "clipe", ocasiao: "cinema", titulo: { pt: "Painéis ao sol", en: "Panels in the sun" }, texto: { pt: "Drone passando sobre um telhado com painéis solares brilhando ao sol da manhã", en: "Drone passing over a roof with solar panels shining in the morning sun" } },
    ],
  },
  {
    id: "pet", nome: { pt: "Pet shop", en: "Pet shop" }, icone: "paw",
    modelos: [
      { id: "banho", tipo: "completo", titulo: { pt: "Banho e tosa", en: "Bath & grooming" }, texto: { pt: "Vídeo do banho e tosa do meu pet shop: cachorro chegando, banho com espuma, secagem e cachorro feliz com laço e chamada para agendar", en: "My pet shop's bath and grooming: dog arriving, foamy bath, drying and a happy dog with a bow and a call to book" } },
      { id: "pet-fofo", tipo: "clipe", ocasiao: "reels", titulo: { pt: "Pet fofo", en: "Cute pet" }, texto: { pt: "Filhote correndo na grama em câmera lenta, orelhas balançando, luz de fim de tarde", en: "Puppy running on grass in slow motion, ears flapping, late afternoon light" } },
    ],
  },
  {
    id: "educacao", nome: { pt: "Cursos e educação", en: "Courses & education" }, icone: "graduation",
    modelos: [
      { id: "curso", tipo: "completo", titulo: { pt: "Divulgar um curso", en: "Promote a course" }, texto: { pt: "Divulgação do meu curso: aluno com dúvida, aula prática envolvente, aluno confiante mostrando o resultado e chamada para se inscrever", en: "Promotion of my course: student with doubts, engaging hands-on class, confident student showing results and a call to enroll" } },
      { id: "professor", tipo: "clipe", ocasiao: "fala", titulo: { pt: "Professor convidando", en: "Teacher inviting" }, texto: { pt: "Professor sorridente numa sala de aula moderna olha para a câmera e diz: \"As inscrições estão abertas, vem aprender com a gente\"", en: "Smiling teacher in a modern classroom looks at the camera and says: \"Enrollment is open, come learn with us\"" } },
    ],
  },
];
