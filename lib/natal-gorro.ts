/**
 * Gorro 3D da Aura (public/natal/gorro.webp, desenhado por código para a versão de Natal) e os pontos que os componentes
 * santa-hat-avatar e santa-hat-logo precisam: onde fica o meio da barra de pelo e onde começa a ponta que balança.
 */
export const GORRO = {
  grande: "/natal/gorro.webp",
  pequeno: "/natal/gorro-260.webp",
  /** largura ÷ altura */
  proporcao: 900 / 707,
  /** meio da barra de pelo, em fração da imagem */
  ancora: [0.369, 0.85],
  /** ponta com pompom, para o gorro na foto */
  ponta: {
    clip: "75.7% 56%, 102% 56%, 102% 102%, 75.7% 102%",
    hole: "75.7% 59.5%, 102% 59.5%, 102% 102%, 75.7% 102%",
    origin: [0.868, 0.56],
  },
  /** a mesma ponta, para o gorro no logo (os dois primeiros pontos são a linha da dobra) */
  pontaLogo: [[0.757, 0.56], [1.03, 0.56], [1.03, 1.03], [0.757, 1.03]],
};
