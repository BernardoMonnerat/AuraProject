import type { Metadata } from "next";
import PaginaLegal from "@/components/legal/PaginaLegal";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como a Aura coleta, usa e protege seus dados, conforme a LGPD. Exporte ou apague seus dados a qualquer momento.",
  alternates: { canonical: "/privacidade" },
};

export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de privacidade" atualizado="10 de dezembro de 2026">
      <p>Esta política explica quais dados a Aura usa, para quê e quais são os seus direitos, de acordo com a Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>1. Dados que coletamos</h2>
      <ul>
        <li><strong>Conta:</strong> nome, e-mail e foto (quando você entra com Google).</li>
        <li><strong>Uso:</strong> suas conversas, o modelo usado em cada resposta, tempo e custo, para mostrar o histórico, o Raio-X e aplicar os limites do plano.</li>
        <li><strong>Pagamento:</strong> plano, valor e situação do pagamento. Os dados do cartão ficam só com o Mercado Pago.</li>
      </ul>
      <h2>2. Para que usamos</h2>
      <p>Para prestar o serviço, cobrar a assinatura, evitar abusos e falar com você sobre a sua conta. Não vendemos seus dados.</p>
      <h2>3. Com quem compartilhamos</h2>
      <p>Suas mensagens são enviadas ao provedor do modelo que vai respondê-las (por exemplo OpenAI, Anthropic ou Google), por meio de intermediário técnico, só para gerar a resposta. Também usamos fornecedores de hospedagem, banco de dados e pagamento, que tratam os dados em nosso nome.</p>
      <h2>4. Seus direitos</h2>
      <p>Você pode exportar ou apagar todos os seus dados a qualquer momento, nas configurações da conta. Também pode pedir correção ou informações pelo e-mail de contato.</p>
      <h2>5. Segurança</h2>
      <p>Cada pessoa só tem acesso às próprias conversas. As chaves dos serviços ficam apenas no servidor, e o acesso aos dados é registrado.</p>
      <h2>6. Contato do encarregado</h2>
      <p>Pedidos sobre dados pessoais: pelo e-mail de contato informado no site.</p>
    </PaginaLegal>
  );
}
