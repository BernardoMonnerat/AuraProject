import type { Metadata } from "next";
import PaginaLegal from "@/components/legal/PaginaLegal";
import { EMPRESA, emailContato, ou } from "@/lib/empresa";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como a Aura coleta, usa, guarda e protege seus dados, conforme a LGPD. Exporte ou apague seus dados a qualquer momento.",
  alternates: { canonical: "/privacidade" },
};

export default function Privacidade() {
  const email = ou(emailContato(), "e-mail de contato");
  const encarregado = `${ou(EMPRESA.encarregadoNome, "nome do encarregado")} (${ou(EMPRESA.encarregadoEmail ?? emailContato(), "e-mail do encarregado")})`;
  return (
    <PaginaLegal titulo="Política de privacidade" atualizado="11 de dezembro de 2026">
      <p>
        Esta política explica, em linguagem simples, quais dados a Aura usa, para quê, com quem compartilha, por quanto tempo guarda e quais são os seus
        direitos, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018) e o Marco Civil da Internet (Lei 12.965/2014).
      </p>

      <h2>1. Quem cuida dos seus dados</h2>
      <p>
        A responsável pelos seus dados (controladora) é <strong>{ou(EMPRESA.razaoSocial, "razão social")}</strong>, CNPJ{" "}
        {ou(EMPRESA.documento, "CNPJ")}, com endereço em {ou(EMPRESA.endereco, "endereço")}. Contato: {email}.
      </p>
      <p>
        Encarregado pelo tratamento de dados pessoais: <strong>{encarregado}</strong>.
      </p>

      <h2>2. Quais dados usamos</h2>
      <ul>
        <li><strong>Conta:</strong> nome, e-mail e foto (quando você entra com Google).</li>
        <li><strong>Chat:</strong> suas mensagens, os arquivos que você anexa, o modelo usado em cada resposta, tempo e custo.</li>
        <li><strong>Aura Studio:</strong> os pedidos de vídeo, as fotos e logos que você envia, os vídeos gerados, o kit da marca e os projetos salvos no editor.</li>
        <li><strong>Pagamento:</strong> plano, valor e situação do pagamento. Os dados do cartão ficam só com o Mercado Pago.</li>
        <li><strong>WhatsApp:</strong> se você ligar a Aura ao WhatsApp, o seu número e as mensagens trocadas com ela.</li>
        <li><strong>Afiliados:</strong> se você entrar no programa, o seu código, a chave Pix para o repasse e as comissões. Quem indica vê só quantas pessoas chegaram e os valores, nunca quem são.</li>
        <li><strong>Equipe (plano Business):</strong> o e-mail das pessoas convidadas e o uso de cada uma.</li>
        <li><strong>Registros de acesso:</strong> endereço IP, data, hora e navegador de cada entrada na conta, como exige o Marco Civil da Internet.</li>
        <li><strong>Visitantes sem conta:</strong> não guardamos o seu IP. Guardamos só um código feito a partir dele, para contar o uso gratuito do dia.</li>
      </ul>

      <h2>3. Para que usamos e com qual base legal</h2>
      <ul>
        <li><strong>Prestar o serviço</strong> (responder no chat, gerar e guardar vídeos, mostrar histórico e limites): execução do contrato.</li>
        <li><strong>Cobrar e emitir comprovantes:</strong> execução do contrato e cumprimento de obrigação legal.</li>
        <li><strong>Guardar os registros de acesso:</strong> cumprimento de obrigação legal (Marco Civil, art. 15).</li>
        <li><strong>Evitar abusos, fraudes e uso proibido</strong> (por exemplo, conferir pedidos de vídeo antes de gerar): legítimo interesse e segurança.</li>
        <li><strong>Avisos sobre a sua conta</strong> (vídeo pronto, pagamento, mudanças nos termos): execução do contrato.</li>
        <li><strong>Novidades por e-mail:</strong> só se você pedir, e você pode sair quando quiser.</li>
      </ul>
      <p>Não vendemos seus dados e não os usamos para anúncios.</p>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li><strong>Empresas de inteligência artificial:</strong> suas mensagens e anexos vão para o modelo que vai responder (por exemplo OpenAI, Anthropic ou Google), por meio de um intermediário técnico (OpenRouter), só para gerar a resposta.</li>
        <li><strong>Empresas de vídeo:</strong> os pedidos e as fotos do Studio vão para o serviço fal.ai e para a IA de vídeo escolhida (Seedance, Kling, Veo ou Hailuo), só para gerar o vídeo.</li>
        <li><strong>Fornecedores que trabalham para nós:</strong> hospedagem (Vercel), banco de dados e arquivos (Supabase), pagamento (Mercado Pago) e WhatsApp (Meta).</li>
        <li><strong>Autoridades:</strong> só quando a lei ou uma ordem judicial exigir.</li>
      </ul>

      <h2>5. Dados fora do Brasil</h2>
      <p>
        Vários desses fornecedores guardam ou processam dados fora do Brasil, principalmente nos Estados Unidos. Essa transferência é necessária para
        prestar o serviço que você contratou e segue as garantias previstas no art. 33 da LGPD, como cláusulas contratuais e políticas de proteção de
        dados dos fornecedores.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <ul>
        <li><strong>Dados da conta, conversas, arquivos e vídeos:</strong> enquanto a sua conta existir. Você pode apagar conversas a qualquer momento.</li>
        <li><strong>Quando você apaga a conta:</strong> tudo é apagado na hora, inclusive fotos e vídeos do Studio.</li>
        <li><strong>Registros de acesso:</strong> 6 meses, mesmo se a conta for apagada, porque a lei manda. Depois disso, são apagados.</li>
        <li><strong>Contagem de uso de visitantes:</strong> 30 dias.</li>
        <li><strong>Registros de pagamento:</strong> ficam com o Mercado Pago pelo prazo que a lei fiscal exige.</li>
      </ul>

      <h2>7. Seus direitos</h2>
      <p>Pela LGPD, você pode, a qualquer momento:</p>
      <ul>
        <li>saber se tratamos seus dados e receber uma cópia deles;</li>
        <li>corrigir dados errados ou desatualizados;</li>
        <li>pedir que apaguemos seus dados, ou que deixemos de usar algum deles;</li>
        <li>levar seus dados para outro serviço (portabilidade);</li>
        <li>saber com quem compartilhamos;</li>
        <li>retirar um consentimento que tenha dado.</li>
      </ul>
      <p>
        Exportar e apagar todos os dados você faz sozinho, nas configurações da conta. Para os outros pedidos, escreva para {encarregado}. Respondemos em até
        15 dias. Se não ficar satisfeito, você pode reclamar na Autoridade Nacional de Proteção de Dados (ANPD), em gov.br/anpd.
      </p>

      <h2>8. Cookies</h2>
      <p>
        Usamos só cookies e armazenamento do navegador necessários para o site funcionar: manter você conectado, lembrar idioma e tema, guardar o código de
        indicação, o rascunho do editor e a compra em andamento. Não usamos cookies de anúncios nem de rastreamento. Se isso mudar, vamos pedir a sua
        permissão antes.
      </p>

      <h2>9. Menores de idade</h2>
      <p>A Aura é feita para maiores de 18 anos. Se soubermos que uma conta é de um menor, ela será apagada.</p>

      <h2>10. Segurança</h2>
      <p>
        Cada pessoa só tem acesso aos próprios dados. As chaves dos serviços ficam apenas no servidor, a conexão é criptografada e o acesso aos dados é
        registrado. Se acontecer um incidente de segurança que possa causar risco a você, avisaremos você e a ANPD.
      </p>

      <h2>11. Mudanças nesta política</h2>
      <p>Se mudarmos algo importante, avisaremos por e-mail ou no site antes de a mudança valer. A data no topo mostra a última atualização.</p>
    </PaginaLegal>
  );
}
