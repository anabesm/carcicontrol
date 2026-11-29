# Frontend do CarciControl

Interface em Vue, TypeScript e Vite. Requer Node.js 22.18+ ou 24.12+; recomendado Node.js 24 LTS.

Execute nesta pasta:

```powershell
npm ci
npm run dev
```

Abra `http://127.0.0.1:5173`. Inicie também o backend na porta `3000`.
Use a conta preparada pelo [cenário de validação](../README.md#base-de-validação)
ou pelo bootstrap do backend. As senhas de validação ficam no `.env` local do backend.

O administrador pode consultar e cadastrar funcionários e viveiros, além de abrir
ciclos de cultivo. O funcionário pode consultar os viveiros, o ciclo ativo e o
histórico e registrar medições.

Em Viveiros, use Novo viveiro para cadastrar uma área. O cadastro usa m² para a
área e metros para a profundidade média, aceitando ponto ou vírgula como separador
decimal. Nos detalhes de um viveiro disponível, o administrador pode abrir um
ciclo com data de início e quantidade de larvas; fornecedor e previsão de despesca
são opcionais. As datas de calendário são exibidas sem deslocamento de fuso.
Um conflito de abertura atualiza a disponibilidade consultando a API novamente.
Os registros e a ocupação são carregados do backend ao abrir ou recarregar a página.

## Configuração da API

As chamadas do navegador usam `/api`. O proxy do Vite encaminha para
`http://127.0.0.1:3000`, removendo o prefixo `/api`. Isso permite usar os cookies de
sessão pela mesma origem, sem armazenar tokens no navegador.
Ao abrir ou recarregar uma rota protegida, o frontend consulta `/auth/me`.
O perfil retornado pelo servidor define a navegação e as restrições de acesso.
Um erro 401 durante o uso retorna ao login com aviso de sessão expirada. Uma falha
de conexão permite tentar novamente, sem tratá-la como erro de credenciais.
O logout invalida a sessão no backend.

Os valores padrão funcionam sem `.env`. Para alterá-los, copie `.env.example`
para `.env` e configure `VITE_API_BASE_URL` e `API_PROXY_TARGET`. Em produção,
configure o servidor web para encaminhar `/api` ao backend e as demais rotas ao
`index.html` da aplicação.

## Estrutura

- `src/assets/main.css`: cores, espaçamentos, tipografia e estilos responsivos.
- `src/components/ui`: botões, campos, avisos, carregamento e estados vazios.
- `src/components/layout`: marca, cabeçalho e navegação.
- `src/config/navigation.ts`: seções e atalhos da aplicação.
- `src/services/api.ts`: cliente JSON com cookies e tratamento de erros HTTP.
- `src/stores/auth.ts`: usuário autenticado e ciclo da sessão.
- `src/views` e `src/router`: páginas e proteção das rotas por perfil.

## Verificação e compilação

```powershell
npm run type-check
npm run test:unit -- --run
npm run build
npm run preview
```

A prévia compilada abre na porta `4173` e também dispõe do proxy local da API.
Os testes verificam cookies, erros da API, restauração e encerramento da sessão,
restrições das rotas, retornos seguros após o login, cadastro de viveiros e
conflitos na abertura de ciclos.

## Operações do cultivo

Ocorrências permite consultar o histórico e, para administradores, registrar
eventos. Despesas e Vendas são restritas ao administrador. O encerramento por
venda ou perda fica nos detalhes do viveiro. A página inicial reúne acessos
rápidos, rotina do dia e alertas. Indicadores reúne os totais e a evolução
das medições. As barras dos ciclos usam a previsão de despesca cadastrada;
não representam crescimento biológico nem encerramento automático.

Para executar a jornada completa no navegador:

```powershell
npm run test:e2e:full
```

Prepare o PostgreSQL e `backend/.env` com `TEST_DATABASE_URL` apontando para um
banco separado terminado em `_test`. O comando compila a interface e a serve
junto da API de testes na porta 4173, usa contas temporárias, executa os cenários e
encerra o servidor que iniciou. Deixe essa porta livre durante o teste.
Para salvar capturas de todas as telas verificadas em desktop e celular,
defina `E2E_SCREENSHOTS=1` antes da execução.

Antes de rodar a suíte completa, inicie também `npm run mail:start` na pasta
`backend`. Os testes de e-mail usam a caixa SMTP local. O cenário de WhatsApp
verifica a prévia com os envios desabilitados.

O link Esqueci minha senha solicita recuperação por e-mail. Para testar localmente,
inicie `npm run mail:start` na pasta `backend` e consulte a mensagem em
`http://127.0.0.1:8025`. O link recebido abre a definição de nova senha e deixa
de funcionar após seu uso ou expiração.

Rotina permite configurar horários e acompanhar pendências de ciclos ativos.
Parâmetros permite manter faixas globais, por viveiro e por fase, preservando
versões anteriores. Relatórios reúne custos, produção e gráficos, com exportação
da página consultada em CSV. A área do povoamento e a quantidade final são
necessárias para alguns indicadores.

WhatsApp permite configurar destinatários, horário, modelo e consultar prévias e
resultados. O envio permanece indisponível até configurar a conta da Meta no
backend. A aplicação distingue aceitação pelo provedor de entrega e leitura
confirmadas pelo webhook. Os segredos ficam exclusivamente no ambiente do backend.

## Aplicativo instalável

O frontend inclui manifesto, ícones e service worker na compilação de produção.
O manifesto e os ícones publicados recebem nomes baseados no conteúdo para
evitar que o instalador reutilize uma logo antiga do cache.
Para testar a instalação localmente, execute `npm run build` e `npm run preview`.
Abra `http://127.0.0.1:4173` e use a opção de instalação do navegador. O modo
de desenvolvimento não registra o service worker. Os testes E2E usam a
compilação de produção para validar também o manifesto e o cache.

Para instalar em um celular, publique a interface e a API no mesmo domínio
com HTTPS. No Android, use Instalar aplicativo; no iPhone, use Compartilhar
e Adicionar à Tela de Início. A instalação não elimina a necessidade do servidor.
O cache contém somente arquivos públicos da interface. A API, os dados dos
usuários e as sessões não são armazenados nele. Sem conexão, é exibida uma
página para tentar novamente; registros de cultivo exigem conexão.
