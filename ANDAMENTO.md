# Bloki • acompanhamento de 14/12/2026

[Versão pública](https://bloki.kiiush-fairplay.workers.dev/) · [Build publicado](https://github.com/Kiiush/Bloki/actions/runs/49365708990) · [Guia técnico](README.md)

## Entregue

- [x] Projeto original e repositório público com histórico de commits, testes, build e publicação automática da main.
- [x] Cloudflare Workers Free confirmado no painel. Worker bloki, ativos estáticos, objeto SQLite por sala, alarme, sessões e WebSocket com hibernação. Token de CI limitado ao Worker deste projeto.
- [x] Tela 3D, modelo articulado, provador, rostos estáticos, lobby, câmera e controles de teclado e toque.
- [x] Cinco jogos, três dificuldades de IA, votação, empates, placar, fantasmas em HTML, pódio, revanche, áudio, português e inglês.
- [x] Canal direto opcional por WebRTC negociado no WebSocket. Sem servidor TURN externo. Nenhuma câmera ou entrada de áudio.
- [x] Inicialização local para Windows, servidor de rede, laboratório e guia de manutenção.

## Acabamento e treino

- Treino local no teclado para os cinco jogos com um a três bots, atalhos de som e tela cheia, placar na pausa da partida, salto com tolerância nas bordas e na aterrissagem.
- Gráficos automáticos, sombras atualizadas até 60 vezes por segundo e reaproveitamento de partículas e objetos repetidos. A tela inicial limita a cena 3D a 60 quadros por segundo, e a votação e os resultados a 30. O jogo em andamento acompanha a tela.
- Em Chrome a 1280 × 720 com quatro personagens, a amostra antes e depois registrou 127 → 51 chamadas de desenho no Chão Traiçoeiro, 140 → 65 no Cor Certa, 271 → 95 no Febre do Ouro, 222 → 100 no Gira-Gira e 311 → 66 no Rei da Plataforma. A taxa durante os jogos ficou entre 165 e 166 FPS após as mudanças. O número de chamadas varia com os acessórios, efeitos e frequência de atualização.
- Verificações com `npm test`, `node tests/render.mjs`, `node tests/practice.mjs` e Playwright. As 18 verificações de lógica passaram. O treino foi testado sem abrir uma conexão de sala.

## Revisão de controles e desempenho

- O controle aceita as duas orientações. Durante as regras e a contagem, os botões respondem ao toque sem disparar ações. O direcional mantido começa a mover o jogador na largada.
- O Cor Certa mostra o símbolo em destaque com tempo em décimos. O Chão Traiçoeiro usa um piso de 8 × 8 a 10 × 10 conforme o número de participantes. Os blocos passam de laranja a vermelho antes da queda.
- A colisão com caixas e rampas leva em conta o raio do corpo. Os 16 testes passaram, incluindo queda no piso único, investidas diagonais, salto e passagem pelas duas rampas.
- Em uma amostra de 90 quadros por cena no Chrome a 1280 × 720 com quatro personagens, as chamadas de desenho por quadro caíram de 297 para 111 no Chão Traiçoeiro, de 478 para 137 no Cor Certa e de 620 para 186 no Febre do Ouro. A taxa permaneceu em 165 a 166 FPS. Os acessórios e as moedas variam a cada execução. Para repetir, rode `node tests/render.mjs` com o servidor local ativo.
- O teste de navegador confirmou toque simultâneo em retrato, posição fixa na contagem e saída sem levantar o dedo. O teste usou emulação no Chrome.

## Evidências da primeira publicação

Testes em Chrome automatizado por Playwright no Windows. As sessões móveis eram contextos separados no mesmo computador, com emulação de toque. Foram usados 1280 × 720, 1120 × 660 e 1440 × 900 no anfitrião, e 844 × 390, 390 × 844 e 740 × 360 em controles.

| Verificação | Resultado observado |
| --- | --- |
| Instalação limpa, build, tipagem e auditoria | npm ci, npm run build e npm audit concluídos. Nenhum alerta do npm audit. Há um aviso de tamanho do módulo 3D de cerca de 544 kB, ou 136 kB comprimido. |
| Regras | 13 testes passaram, incluindo 9 torneios de 15 rodadas. Foram 135 rodadas de simulação cobrindo 2, 3 e 4 jogadores em três dificuldades. Incluem empates, exclusão de jogo recente, votos, moedas, pisos, cores, perfil e fantasma. |
| Sala local | Recusa de nome inválido, mensagem fora de faixa e sequência antiga, limitação de privilégios, sessão duplicada, entrada bloqueada durante partida, recuperação do anfitrião e encerramento. |
| Celulares emulados | QR decodificado a partir da imagem, entrada manual, quinta vaga recusada, troca de aparência replicada, perfil e reconexão após recarregar, modo canhoto, rotação, joystick com pulo simultâneo, toque cancelado e perda de foco. |
| Partida pública | Teste de três rodadas em tempo normal com duas sessões móveis, teclado e bot. Pausa, substituição após cerca de cinco segundos, reconexão, placar, pódio, pedido de revanche e retorno ao lobby passaram. |
| Torneio longo | Local e público chegaram ao pódio de 15 rodadas em navegador com relógio acelerado. Na execução pública o teste avançou 52 ms por quadro. O heap JS amostrado em cada resultado variou de 10 a 36 MB. O pódio registrou 30 geometrias e 8 texturas no contador do Three.js. São amostras, sem garantia de ausência de vazamentos. |
| Quatro controles | Uma sala pública com quatro sessões móveis, três diretas e uma com WebRTC desabilitado. Os cinco jogos foram iniciados separadamente pelo menu normal. As ações A e B foram exercitadas. |
| Eliminação | Na versão pública, o controle de um jogador eliminado perdeu A e B. Seu rosto 2D respondeu ao joystick na tela principal. |
| Hospedagem | 23 arquivos públicos validados por SHA-256 contra o build local. Testes de telefone e tela repetidos após o deploy. |
| Windows | O lote iniciou o servidor usando o IP da placa Wi-Fi. A entrada pelo endereço da rede foi validada no mesmo computador. |

## Desempenho e limites

- Tela principal a 1280 × 720. Mediana amostrada de 165 FPS durante gameplay na execução pública em tempo normal. A medição usa quadros da animação do navegador e pode variar bastante entre computadores. O relógio acelerado não foi usado para medir desempenho.
- O indicador mede a viagem completa de uma mensagem de teste do celular ao anfitrião e de volta. Em sessão pública com o canal direto estabelecido, mediana de 2 ms, com leitura entre 0 e 4 ms durante o jogo. Valores abaixo de 1 ms podem arredondar para zero. Antes de estabelecer o canal direto, o primeiro eco chegou a 363 ms.
- Na partida pública que dependia exclusivamente do retransmissor WebSocket antes da otimização, a mediana foi 327 ms. O teste posterior com quatro controles confirmou que um participante sem canal direto continuou dependendo de uma rota de centenas de milissegundos. O RTT não mede atraso físico de toque até o monitor. A rede Wi-Fi e o hardware de celulares reais ainda precisam de validação.
- Correções feitas durante os testes incluem posição inicial sob uma ponte, contato em rampas, força de investida, QR encoberto, contraste de cartões, leitura do quarto lugar, seleção indevida de adaptador virtual e transição assíncrona do controle após reconexão. O teste passou a esperar o joystick e a ausência de botões ao mesmo tempo.
- Houve uma resposta 404 transitória para um módulo durante a propagação de uma atualização. O arquivo respondeu 200 em seguida, a comparação dos 23 arquivos passou e o torneio foi repetido com sucesso.

## Próximas verificações

1. Jogar em Safari no iPhone e Chrome no Android físicos para avaliar vibração, ergonomia, tela cheia e latência. A captura do QR foi validada por decodificação automatizada, sem câmera física.
2. Observar uma sessão extensa em notebook menos potente. A verificação de áudio confirmou o contexto ativo e sinal da música do menu no navegador (pico de amplitude de 0,221 na amostra), sem avaliação auditiva em alto-falantes ou TV.
3. Medir concorrência antes de promover o jogo para grupos grandes. A capacidade no README é calculada pelas cotas gratuitas, sem ensaio de carga. O limite real é compartilhado com os demais serviços da conta.

