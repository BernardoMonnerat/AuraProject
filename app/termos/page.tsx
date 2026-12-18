import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal from "@/components/legal/PaginaLegal";
import { EMPRESA, emailContato, ou } from "@/lib/empresa";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso da Aura e do Aura Studio: conta, planos, créditos, pagamento com Pix ou cartão, cancelamento, garantia de 7 dias e uso permitido.",
  alternates: { canonical: "/termos" },
};

export default function Termos() {
  const email = ou(emailContato(), "e-mail de contato");
  return (
    <PaginaLegal titulo="Termos de uso" atualizado="11 de dezembro de 2026">
      <p>
        Estes termos explicam as regras para usar a Aura e o Aura Studio. Ao criar uma conta ou assinar um plano, você concorda com eles e com a nossa{" "}
        <Link href="/privacidade">Política de privacidade</Link>.
      </p>
      <p>
        A Aura é oferecida por <strong>{ou(EMPRESA.razaoSocial, "razão social")}</strong>, CNPJ {ou(EMPRESA.documento, "CNPJ")}, com endereço em{" "}
        {ou(EMPRESA.endereco, "endereço")}. Atendimento: {email}.
      </p>

      <h2>1. O que é a Aura</h2>
      <p>
        A Aura dá acesso, numa só tela, a modelos de inteligência artificial de várias empresas, para conversar (chat) e para criar vídeos (Aura Studio). As
        respostas e os vídeos são gerados por IA e podem conter erros: confira informações importantes antes de usá-las em decisões jurídicas, médicas,
        financeiras ou parecidas.
      </p>

      <h2>2. Quem pode usar</h2>
      <p>É preciso ter 18 anos ou mais. Você é responsável pela sua conta, pela senha e pelo que é feito com ela.</p>

      <h2>3. Uso permitido</h2>
      <p>Não é permitido usar a Aura para:</p>
      <ul>
        <li>qualquer atividade ilegal, fraude, golpe ou ameaça;</li>
        <li>conteúdo sexual, conteúdo com menores de idade em situação sensível, violência explícita ou discurso de ódio;</li>
        <li>criar vídeo ou imagem de pessoa real sem autorização dela, ou se passar por outra pessoa (deepfake);</li>
        <li>propaganda eleitoral sem seguir as regras da Justiça Eleitoral, que proíbem deepfake e exigem avisar quando há IA;</li>
        <li>violar direitos de outras pessoas, como direitos autorais, marca e imagem;</li>
        <li>tentar burlar os limites, os créditos ou a segurança do serviço.</li>
      </ul>
      <p>Os pedidos de vídeo são conferidos antes de gerar, e os proibidos são recusados sem gastar créditos.</p>

      <h2>4. O que você cria</h2>
      <ul>
        <li>As conversas e os vídeos que você cria são seus, e você pode usá-los, inclusive para fins comerciais, respeitando estes termos e a lei.</li>
        <li>Ao enviar uma foto, logo ou arquivo, você garante que tem o direito de usá-lo. Se aparecer uma pessoa, você precisa da autorização dela.</li>
        <li>Você é responsável pelo uso que faz do conteúdo gerado. Ao publicar vídeos feitos com IA, recomendamos avisar que foram feitos com IA.</li>
      </ul>

      <h2>5. Planos e pagamento</h2>
      <ul>
        <li>O plano Grátis tem limite diário de uso.</li>
        <li>Os planos pagos são cobrados em reais, por Pix ou cartão, processados pelo Mercado Pago. A Aura não guarda dados de cartão.</li>
        <li>No cartão, a cobrança é renovada automaticamente a cada mês ou ano, conforme o ciclo escolhido. No Pix, cada período é pago à parte.</li>
        <li>Os limites de cada plano aparecem na página de planos. Se mudarmos limites ou preços, avisaremos antes; quem já pagou mantém o que contratou até o fim do período.</li>
      </ul>

      <h2>6. Créditos do Aura Studio</h2>
      <ul>
        <li>Cada vídeo gasta créditos conforme a IA e a duração. Você vê o custo antes de gerar.</li>
        <li>Os créditos que vêm com o plano valem por 2 meses: o que sobra num mês passa para o seguinte. Créditos de pacote avulso, de teste e de indicação não vencem.</li>
        <li>Se um vídeo falhar, os créditos dele voltam automaticamente.</li>
        <li>Créditos não são trocados por dinheiro, salvo o reembolso previsto no item 7.</li>
      </ul>

      <h3>Créditos do Aura Code</h3>
      <ul>
        <li>São vendidos em pacotes avulsos e valem só no Aura Code. Não vencem.</li>
        <li>O Code usa primeiro a cota do seu plano. Quando ela não cobre o pedido (plano grátis, cota das IAs top do mês usada ou limite do dia ou do mês), ou quando você escolhe, o pedido usa os créditos.</li>
        <li>Cada pedido gasta pelo custo real de IA. A Aura reserva uma estimativa antes e devolve a sobra no fim.</li>
        <li>Créditos não são trocados por dinheiro, salvo o reembolso previsto no item 7.</li>
      </ul>

      <h2>7. Cancelamento e garantia</h2>
      <p>
        Você pode cancelar quando quiser, sem multa, pedindo pelo atendimento ({email}). O plano continua ativo até o fim do período já pago.
        Nos primeiros 7 dias após a primeira compra, você pode desistir e receber o valor integral de volta, como prevê o art. 49 do Código de Defesa do
        Consumidor.
      </p>

      <h2>8. Suspensão da conta</h2>
      <p>
        Se uma conta descumprir estes termos, podemos limitar o uso, recusar pedidos ou suspender a conta. Em casos graves ou ilegais, a suspensão pode ser
        imediata e os dados podem ser entregues às autoridades, quando a lei exigir.
      </p>

      <h2>9. Modelos de outras empresas</h2>
      <p>
        A Aura é independente e não é afiliada às empresas cujos modelos oferece. A disponibilidade de cada modelo depende dessas empresas e pode mudar; se
        um modelo sair, oferecemos outro equivalente.
      </p>

      <h2>10. Responsabilidade</h2>
      <p>
        Fazemos o possível para a Aura funcionar bem e sem interrupções, mas ela pode ficar fora do ar por manutenção ou por falha de fornecedores. A Aura não
        responde pelo uso que você faz das respostas e dos vídeos gerados. Nada nestes termos tira os direitos que o Código de Defesa do Consumidor garante a
        você.
      </p>

      <h2>11. Programa de afiliados</h2>
      <p>
        A participação é gratuita e não cria vínculo de emprego, sociedade ou representação. As comissões, os prazos e o que não é permitido estão na{" "}
        <a href="/afiliados#regras">página do programa</a> e fazem parte destes termos. Impostos sobre o que você receber são por sua conta. Se as regras
        mudarem, as comissões já geradas seguem a regra antiga. Se você apagar a conta, as comissões ainda não pagas são perdidas.
      </p>

      <h2>12. Mudanças nestes termos</h2>
      <p>Se mudarmos algo importante, avisaremos por e-mail ou no site pelo menos 15 dias antes. Se não concordar, você pode cancelar sem custo.</p>

      <h2>13. Lei e foro</h2>
      <p>
        Estes termos seguem as leis do Brasil. Qualquer disputa pode ser levada ao foro da cidade onde você mora, como garante o Código de Defesa do
        Consumidor. Antes disso, fale com a gente pelo {email}: quase tudo se resolve por lá.
      </p>
    </PaginaLegal>
  );
}
