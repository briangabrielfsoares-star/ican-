# ICANT — loja + painel admin

Projeto estático pronto para abrir no navegador, subir no GitHub Pages/Vercel ou evoluir com Firebase.

## Como abrir

1. Abra `index.html` para ver a loja.
2. Abra `admin.html` para entrar no painel.
3. Senha padrão do admin: `87759129Br**`

## O que já está funcionando

- Home dark premium no estilo da referência enviada.
- Produtos fake cadastrados para não ficar vazio.
- Categorias: camisetas, calças, calçados e acessórios.
- Carrinho funcional.
- Checkout com pedido salvo.
- PIX copia e cola gerado quando você configurar sua chave PIX no painel.
- QR Code PIX online usando serviço externo de QR.
- Atendimento dentro do site, com chamados aparecendo no painel admin.
- Botão de WhatsApp opcional, configurável no painel.
- Painel admin para adicionar, editar e excluir produtos.
- Upload de imagem no admin por arquivo ou por URL.
- Configuração de PIX, WhatsApp, Instagram, senha, frete e link de pagamento externo.
- Monte seu outfit com peças da loja.

## Importante sobre produção

Esta versão salva dados no `localStorage` do navegador. Ela é ótima como protótipo funcional e base visual, mas não é segurança real de produção porque o painel e a senha ficam no front-end.

Para uma loja real em produção, o próximo passo é ligar:

- Firebase Auth para login seguro.
- Firestore para produtos, pedidos e atendimentos sincronizados.
- Firebase Storage para imagens.
- Mercado Pago, Stripe ou gateway PIX oficial para confirmação automática de pagamento.

## Onde configurar sua chave PIX

Entre no painel admin > Configurações > Chave PIX.

Você pode colocar CPF, CNPJ, telefone, e-mail ou chave aleatória. Também ajuste o nome e a cidade do recebedor.
