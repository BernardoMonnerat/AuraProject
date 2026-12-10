import type { Metadata } from "next";
import PaginaLegal from "@/components/legal/PaginaLegal";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso da Aura: conta, planos, pagamento com Pix ou cartão, cancelamento e garantia de 7 dias.",
  alternates: { canonical: "/termos" },
};

export default function Termos() {
  return (
    <PaginaLegal titulo="Termos de uso" atualizado="10 de dezembro de 2026">
      <p>Estes termos explicam as regras para usar a Aura. Ao criar uma conta ou assinar um plano, você concorda com eles.</p>
      <h2>1. O que é a Aura</h2>
      <p>A Aura é um assistente que dá acesso a modelos de inteligência artificial de diferentes empresas em uma só interface. As respostas são geradas por IA e podem conter erros: confira informações importantes antes de usá-las em decisões jurídicas, médicas, financeiras ou similares.</p>
      <h2>2. Conta</h2>
      <p>Você é responsável pela sua conta e pelo que é feito com ela. Não é permitido usar a Aura para atividades ilegais, para gerar conteúdo que viole direitos de terceiros ou para tentar burlar os limites e a segurança do serviço.</p>
      <h2>3. Planos e pagamento</h2>
      <ul>
        <li>O plano Grátis tem limite diário de uso.</li>
        <li>Os planos pagos são cobrados em reais, por Pix ou cartão, processados pelo Mercado Pago. A Aura não armazena dados de cartão.</li>
        <li>No cartão, a cobrança é renovada automaticamente a cada mês ou ano, conforme o ciclo escolhido. No Pix, cada período é pago à parte.</li>
        <li>Os limites de uso de cada plano aparecem na página de planos e podem ser ajustados com aviso prévio.</li>
      </ul>
      <h2>4. Cancelamento e garantia</h2>
      <p>Você pode cancelar quando quiser, sem multa; o plano continua ativo até o fim do período já pago. Nos primeiros 7 dias após a primeira compra, você pode pedir o reembolso integral, como prevê o Código de Defesa do Consumidor.</p>
      <h2>5. Modelos de terceiros</h2>
      <p>A Aura é independente e não é afiliada às empresas cujos modelos oferece. A disponibilidade de cada modelo depende dessas empresas e pode mudar.</p>
      <h2>6. Contato</h2>
      <p>Dúvidas sobre estes termos: pelo e-mail de contato informado no site.</p>
    </PaginaLegal>
  );
}
