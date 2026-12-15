# BLOKI

**[Abrir o jogo](https://bloki.kiiush-fairplay.workers.dev/) · [Entrar pelo celular](https://bloki.kiiush-fairplay.workers.dev/?join) · [Código](https://github.com/Kiiush/Bloki) · [Publicações](https://github.com/Kiiush/Bloki/actions/workflows/publish.yml)**

Festa em uma tela, para 2 a 4 pessoas ou bots. Os jogadores usam os próprios celulares e acompanham a mesma tela. A interface está disponível em português brasileiro e inglês.

Para praticar, abra **Treinar com bots**, escolha de um a três adversários e selecione um dos cinco jogos. O treino usa o teclado e dispensa a criação de uma sala. Dá para reiniciar pela pausa ou repetir depois do resultado.

Em **Configurações → Gráficos**, a opção **Automático** ajusta a resolução da cena 3D quando a taxa de quadros cai por alguns segundos. O texto permanece na resolução da tela. As opções manuais continuam disponíveis e as preferências salvas são preservadas.

## Primeira partida

1. Abra o jogo no notebook ou PC, de preferência em paisagem. Se quiser usar uma TV, espelhe a tela do computador. Ative o áudio com um clique.
2. Clique em **Criar sala**. Deixe a aba visível. O anfitrião pode ficar só com a tela.
3. Cada jogador escaneia o QR ou abre o link de entrada e digita o código de cinco caracteres. Também é possível copiar o convite do lobby. Compartilhe-o só com quem vai participar.
4. Escolha seu nome e entre. Em **Visual**, troque peças e cores. Em **Controles**, ajuste o joystick, o tamanho dos botões, a sensibilidade, a vibração e o lado das mãos. O navegador salva o perfil localmente. Jogue com o celular em pé ou deitado. Durante a contagem, mantenha o direcional na posição desejada para sair no JÁ!
5. Na engrenagem do anfitrião, escolha 3, 5, 10 ou 15 rodadas, votação de 10, 15 ou 30 segundos, dificuldade dos bots, jogos habilitados, qualidade, idioma e volumes. Para jogar sozinho, use **Jogar no teclado** e **Adicionar bot**. Até três bots podem acompanhar um jogador.
6. Inicie a partida. Cada participante vota em um cartão. No teclado, use 1 a 3 ou clique. Se só um jogo estiver ativo, a partida começa direto na apresentação. Após as regras e a contagem, jogue. No final, os celulares podem pedir revanche e o anfitrião decide entre repetir e voltar ao lobby.

| Ação | Celular | Teclado do anfitrião |
| --- | --- | --- |
| Mover | Joystick de 360° | WASD ou setas |
| Pular | A | Espaço |
| Investida ou dash | B | Shift |
| Fantasma | Só joystick | WASD ou setas |
| Pausar ou encerrar | Reservado ao anfitrião | Esc ou botão de pausa |
| Tela cheia | Botão ⛶ | F |
| Ativar ou silenciar o áudio | — | M |

Para reduzir o atraso, conecte os celulares e o computador à mesma rede Wi-Fi. Se a rede de visitantes isolar dispositivos, o jogo pode precisar passar pela internet. A partida depende de todos verem a tela principal. O site não transmite vídeo para quem está em outro lugar.

## Minigames

| Jogo | Objetivo | Tempo máximo |
| --- | --- | --- |
| Rei da Plataforma | Acerte investidas e pule para escapar. A borda avisa e encolhe a partir de 15 s. | 60 s |
| Chão Traiçoeiro | Sobreviva em um único piso. Cada bloco dura mais 0,7 s após o primeiro passo. | 60 s |
| Febre do Ouro | Colete bronze, prata e ouro de valores 1, 3 e 5. A seta aponta a região da chuva de ouro nos últimos 10 s. | 45 s |
| Gira-Gira | Pule a barra baixa e evite saltar sob a alta, que chega aos 30 s. Recupere o equilíbrio após o impacto. | 60 s |
| Cor Certa | Alcance a cor e o símbolo indicados antes da queda dos blocos errados. O prazo diminui até 2,15 s. | 60 s |

A investida e o dash têm recarga de três segundos. A eliminação troca o boneco por um rosto 2D sem colisões, sobre a tela. Rodadas de sobrevivência podem terminar cedo. Os sobreviventes no fim dividem a primeira posição. Quem empata recebe a mesma colocação e os mesmos pontos. Por exemplo, dois primeiros e um terceiro ganham 10, 10 e 3. A tabela completa é 10, 6, 3 e 1. A coleta de moedas só define a ordem da rodada. A votação favorece jogos menos usados, evita repetir a última opção quando há alternativas suficientes e sorteia entre os mais votados em caso de empate.

## Windows e desenvolvimento local

A raiz é a pasta que contém este README e [INICIAR_BLOKI.bat](INICIAR_BLOKI.bat). Para a versão pública, basta o navegador. Para executar o código localmente, use Node.js 24 LTS com npm. A primeira instalação precisa de internet.

- Dê dois cliques em **INICIAR_BLOKI.bat**. Ele instala as dependências ausentes, verifica tipos, gera a versão web e inicia o servidor local com o mesmo código de salas.
- Abra [localhost:8787](http://localhost:8787) no computador. Os celulares usam o QR da rede local. A janela do servidor fica aberta enquanto você joga localmente. Para encerrar, pressione Ctrl+C.
- Com várias placas de rede, o servidor prioriza Wi-Fi. Para escolher manualmente, defina `BLOKI_IP` no terminal antes de iniciar. Se a porta estiver ocupada, defina `PORT`. A rede deve permitir acesso entre dispositivos na porta escolhida. Não encaminhe a porta no roteador.
- HTTP de rede local pode limitar cópia para a área de transferência, bloqueio de orientação, vibração ou outras APIs. Use a versão HTTPS se necessário. Uma janela anônima pode perder o perfil quando for fechada.

```powershell
npm ci
npm test
npm run dev
```

Após alterar o código, pare e reinicie `npm run dev`. Ele refaz o build. `npm start` usa o build existente. O servidor local é independente da Cloudflare e usa armazenamento temporário. Não há instalação no celular.

### Laboratório

Abra [/?dev](http://localhost:8787/?dev) no servidor local. Expanda **Laboratório**, escolha o jogo e de um a três bots e use **Reiniciar**. A partida de teste usa teclado, pula votação e apresentação e pode rodar sem criar sala. Há ações para eliminar, testar pontuação, ajustar velocidade, avançar fases e inspecionar posição, contato com o chão e FPS. O modo também expõe `window.inspectBloki()` para testes do anfitrião. A tela normal omite essas ferramentas.

## Arquitetura

- TypeScript, [Vite](https://vite.dev/guide/) e [Three.js com WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html). A tela principal desenha personagens articulados, ilhas, placares e pódio. A câmera ortográfica enquadra a arena inteira. No Chão Traiçoeiro ela acompanha a altura dos sobreviventes e oculta blocos que encobrem jogadores. O cenário usa geometrias e materiais compartilhados, blocos instanciados e um limite de 110 partículas de impacto ou confete.
- `src/core.ts` contém física cinemática a 60 Hz, vetores de movimento, salto, chão, impulsos, colisões, votação e classificação. Para os discos, rampas e blocos atuais, bastam testes analíticos. As roupas não afetam a simulação. A IA calcula comandos sob as mesmas regras dos jogadores.
- `src/host.ts` conduz o torneio. `src/phone.ts` renderiza formulários, cartões e controles. O telefone só importa o boneco 3D ao abrir o provador. Os rostos em `src/faces.ts` são texturas estáticas transparentes. O fantasma reutiliza a textura em um elemento HTML.
- `src/audio.ts` sintetiza dez trilhas originais e efeitos com [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices). O áudio começa após interação no anfitrião. Os celulares usam apenas feedback visual e tátil.
- `server/room.ts` implementa um Worker e um Durable Object com armazenamento SQLite por sala. Usa a [API de hibernação](https://developers.cloudflare.com/durable-objects/api/state/) e um alarme por sala. A configuração de publicação está em `scripts/deploy.mjs`. O simulador local é Miniflare.
- A identidade, o controle de vagas e os comandos administrativos usam WebSocket. O jogo tenta estabelecer um [canal WebRTC criptografado](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels) entre cada controle e a tela. Não solicita áudio, câmera, STUN ou TURN externo. A negociação passa pela sessão da sala. O canal direto transporta somente entradas e medição de latência. Quando indisponível, o WebSocket encaminha os comandos.
- O controle agrupa mudanças analógicas em intervalos de cerca de 40 ms, renova movimento sustentado, transmite ações imediatamente e zera a direção em cancelamentos ou perda de foco. O anfitrião descarta sequências antigas e corta movimento sem renovação após 460 ms. Após cerca de cinco segundos de desconexão ou falta de sinal, um bot assume. A sessão válida devolve o controle. Nenhum fluxo contínuo de física é enviado aos celulares.
- Cada sessão tem uma chave aleatória, separada do código. Uma nova conexão com a mesma chave substitui a anterior. O backend confere origem, formato, perfil e função, limita mensagens a 2.400 caracteres e 60 por segundo por conexão, e limita as tentativas de conexão no Worker. O código de sala é um convite compartilhável. Não há conta, pagamentos ou verificação de identidade pessoal.
- A aba do anfitrião tenta recuperar sua conexão enquanto conserva a simulação. Fechar ou recarregar a aba perde a partida. Sem reconexão do anfitrião, o servidor encerra a sala no ciclo de limpeza após cerca de um a dois minutos. O limite de sala é quatro horas, com encerramento por inatividade após aproximadamente 30 minutos sem atualizações do anfitrião. Não há migração de anfitrião.

## Custos e capacidade

Plano **Workers Free**, verificado em 14/12/2026. Sem domínio comprado, servidor dedicado ou assinatura paga. O endereço workers.dev permanece disponível independentemente do PC enquanto o projeto e a conta estiverem ativos. O Worker serve os arquivos e as salas na mesma origem HTTPS. GitHub Pages é [hospedagem estática](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) e precisaria de um backend separado. A Cloudflare [recomenda Workers para projetos novos](https://developers.cloudflare.com/workers/static-assets/). O projeto usa os [executores padrão gratuitos de repositórios públicos](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

| Recurso | Limite do plano ou da aplicação |
| --- | --- |
| [Worker e tráfego](https://developers.cloudflare.com/workers/platform/pricing/) | 100 mil requisições dinâmicas por dia e 10 ms de CPU por invocação no Worker Free. O upgrade WebSocket conta uma vez. Arquivos estáticos servidos diretamente têm requisições gratuitas e ilimitadas. |
| [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 100 mil requisições equivalentes e 13 mil GB-s por dia. Cada 20 mensagens WebSocket recebidas contam como uma requisição para a cota de computação. Saídas não entram nessa relação. Duração é calculada sobre 128 MB por objeto ativo. |
| [Armazenamento e CPU](https://developers.cloudflare.com/durable-objects/platform/limits/) | 5 GB SQLite na conta Free, 5 milhões de linhas lidas e 100 mil escritas por dia. Limite padrão de 30 s de CPU por evento do objeto. A sala grava membros e metadados, não a simulação. |
| [Conexões](https://developers.cloudflare.com/durable-objects/api/state/) | A API aceita até 32.768 sockets em hibernação por objeto, sujeita aos recursos. Bloki usa uma tela e até quatro controles, com teto de dez sockets transitórios na sala. |

**Estimativa conservadora de uma sessão de 30 minutos**. Com quatro controles enviando 25 atualizações por segundo continuamente pelo WebSocket, a sala usa cerca de 9.000 requisições equivalentes só de movimento. Reservando 10% para outros eventos, cabem cerca de **9 a 10 salas desse tipo simultâneas por meia hora** se a cota diária estiver inteira. Com canal direto e um objeto acordado o tempo todo, 1.800 × 0,125 = 225 GB-s por sala, o que dá um teto teórico de 57 salas de meia hora pela duração. Planeje **até cerca de 45** nesse cenário, com folga para outras operações. Esses números são orçamentos diários divididos pelo custo estimado de cada partida, não um teste de carga ou garantia. Outras aplicações na conta, reconexões, pausas e o ritmo de comandos mudam o resultado. As cotas diárias reiniciam às 00h UTC. Ao excedê-las no Free, algumas operações podem falhar até a renovação. Não foi configurado upgrade automático.

## Manutenção

### Adicionar um minigame

1. Crie um arquivo em `src/games/` exportando um `Game`. Use `spin.ts` como referência para sobrevivência e `gold.ts` para placar. Declare identificador, tema, duração, inclinação e largura de câmera, faixa de áudio e eventual ação B.
2. Em `setup` inicialize o mundo. `step` atualiza a arena, `floor` fornece a altura de apoio e `after` aplica regras por participante. `bot` devolve uma entrada comum. Use `w.kill(p)` para eliminar. `finish` substitui a condição padrão de último sobrevivente e `metric` retorna o valor a ordenar do maior para o menor.
3. Para elementos próprios, use `decorate(stage, w)` e retorne a função de animação. Anexe modelos a `stage.root` e crie recursos com `stage.kit` para descarte automático. Cancele recursos externos em `cleanup`. Para geometrias-base novas, estenda a seleção de cenário em `src/stage.ts`. Trilhas e efeitos ficam em `src/audio.ts`.
4. Registre o jogo em `src/games/index.ts` e o identificador permitido em `src/shared.ts`. Adicione as chaves do nome e do nome seguido de `Rule` a `src/i18n.ts` e uma ilustração `public/<id>.svg`. Atualize a contagem do menu e inclua o novo jogo nos testes.
5. Confira o laboratório, uma partida com votação e outra com apenas o novo jogo habilitado. Configurações locais anteriores podem exigir marcar a nova opção.

### Cosméticos e balanceamento

- As quantidades e os limites de validação ficam em `sizes`, em `src/shared.ts`. Há 12 peles, 32 rostos, 10 cabelos, 12 chapéus, 12 camisas, 8 calças, 6 sapatos, 8 acessórios e 5 comemorações. Cabelo, chapéu e acessório incluem uma opção adicional sem peça. Adicione o desenho em `src/art.ts` ou a textura em `src/faces.ts`, aumente a contagem correspondente e confira o provador e o fantasma. Preserve os índices antigos.
- Ajuste `rules` em `src/core.ts` para aceleração, salto, gravidade, recarga, impulso, pontos, erros, reação e atraso de substituição. `goldRules` em `src/games/gold.ts` controla as moedas. As progressões da borda, cores, barras e pisos estão nos módulos respectivos.
- Para testar uma nova tradução, altere `src/i18n.ts`. Os pares atuais seguem a ordem português, inglês. As fontes Lilita One e Nunito estão empacotadas localmente. Licenças de terceiros em `public/licenses/`.

### Atualizar a versão pública

Execute os testes e o build, revise as mudanças, faça commit e envie para `main`. [O fluxo de publicação](.github/workflows/publish.yml) executa instalação limpa, testes, verificação dos tipos, build e [envio direto à Cloudflare](https://developers.cloudflare.com/workers/static-assets/direct-upload/). Alterações apenas em Markdown dispensam publicação. É possível iniciar o fluxo manualmente na aba Actions.

Os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` já estão configurados no GitHub. O token tem papel de editor limitado ao Worker bloki. Não coloque valores no repositório. A classe Room com SQLite foi provisionada na migração inicial v1. Mudanças de classe ou de armazenamento exigem planejar outra migração. Aguarde a distribuição do build antes de abrir novas salas. Faça atualizações fora de partidas importantes e recarregue abas antigas antes de jogar.

## Resultados de 14/12/2026

A [primeira versão publicada](https://github.com/Kiiush/Bloki/actions/runs/49365708990) passou pelos testes de três rodadas em tempo normal e 15 com relógio acelerado, até pódio e revanche. Os 23 arquivos hospedados coincidiram com o build local. Os 13 testes de regras passaram, incluindo 135 rodadas simuladas.

Em Chrome a 1280 × 720 no PC de teste, a partida pública em tempo normal teve mediana de **165 FPS** e **2 ms de ida e volta** após conectar o canal direto. Uma partida pública anterior só por WebSocket apresentou **327 ms**. O teste com quatro controles nessa versão registrou um eco de **365 ms** no controle que usou apenas WebSocket. A conexão direta pode melhorar bastante a resposta.

Os controles foram emulados no mesmo PC, inclusive no teste de quatro jogadores. Faltam medições em celulares físicos, TVs e redes diferentes. A memória JS amostrada nos resultados das 15 rodadas públicas ficou entre 10 e 36 MB. Consulte [ANDAMENTO.md](ANDAMENTO.md) para o método, correções e limitações.

## Testes reproduzíveis

```powershell
npm test
npm run build
npm start
```

Com o servidor local aberto, use outro terminal na mesma pasta. Os testes de navegador usam Chrome instalado, ou outro canal Chromium compatível indicado em `CHANNEL`.

```powershell
npm run test:room
npm run e2e
node tests/inspect.mjs
$env:LONG = "1"
npm run e2e
Remove-Item Env:LONG
$env:URL = "https://bloki.kiiush-fairplay.workers.dev"
npm run e2e
```

`LONG` acelera o relógio do anfitrião para atravessar 15 rodadas. O FPS dessa execução é artificial. `SHORT` limita o teste ao primeiro ciclo com reconexão. Capturas de inspeção são gravadas em `reports/`, ignorada pelo Git. Veja os [resultados e limitações](ANDAMENTO.md).

