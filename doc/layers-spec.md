# KIIS — Camadas de Evolução

Este documento não é uma documentação da implementação do código.
Ele não define classes, diretórios, APIs ou detalhes técnicos específicos.

Seu objetivo é servir como uma referência para a IA de desenvolvimento e para os desenvolvedores
entenderem COMO descobrir, priorizar e escolher os próximos passos de evolução do KIIS.

As camadas representam uma visão progressiva do produto, da fundação mais básica até a inteligência
de investimento propriamente dita.

A ideia central é usar as camadas como um algoritmo de decisão para descobrir qual é o próximo passo:

1. Comece pela camada mais alta que representa o objetivo do produto.
2. Pergunte: "Consigo construir algo significativo desta camada agora?"
3. Para isso, verifique se as camadas abaixo já fornecem as capacidades necessárias.
4. Se a camada não puder ser construída de forma significativa porque depende de capacidades ausentes
   em camadas inferiores, desça uma camada.
5. Continue descendo até encontrar a camada mais alta que seja realmente executável com a fundação atual.
6. O próximo trabalho prioritário deve maximizar o avanço nessa camada, fortalecendo as camadas inferiores
   apenas na medida necessária para remover os gargalos que impedem o avanço.

Portanto, as camadas não devem ser interpretadas como uma sequência rígida em que uma camada precisa
ser completamente concluída antes da próxima começar.

A abordagem preferida é construir verticalmente quando possível:

- fortalecer o mínimo necessário da camada inferior;
- habilitar uma capacidade da camada superior;
- validar essa capacidade em um caso real do KIIS;
- evoluir novamente conforme surgirem novos gargalos.

O objetivo é evitar dois problemas:

- construir infraestrutura que ainda não desbloqueia nenhuma capacidade relevante do KIIS;
- construir funcionalidades de uma camada superior que dependam de capacidades inexistentes ou frágeis
  nas camadas inferiores.

As camadas são:

## Camada 5 — Inteligência de investimento

É a camada mais próxima do objetivo final do KIIS.

Representa a capacidade do sistema de produzir inteligência de investimento útil, contextualizada,
evidenciada e orientada ao domínio.

Exemplos conceituais:

- análises de empresas;
- avaliação de teses;
- identificação de oportunidades;
- análise de riscos;
- interpretação de eventos;
- síntese de informações relevantes para decisões de investimento.

Esta camada depende principalmente da existência de conhecimento estruturado e confiável na Camada 4.

---

## Camada 4 — Conhecimento

Representa o conhecimento persistente e estruturado do KIIS.

Inclui conceitos como:

- empresas;
- eventos;
- teses;
- hipóteses;
- análises;
- evidências;
- fontes;
- observações;
- conexões entre entidades;
- confiança;
- histórico e evolução do conhecimento.

O objetivo é que o sistema não apenas produza uma resposta temporária, mas consiga transformar evidências
em conhecimento reutilizável e relacionado.

Esta camada depende de uma memória persistente da aplicação suficientemente estruturada na Camada 2
e pode ser alimentada e evoluída pelos agentes da Camada 3.

---

## Camada 3 — Agentes e automações

Representa a capacidade do sistema de executar trabalho de forma autônoma ou semiautônoma.

Inclui:

- agentes;
- workflows;
- execução de tools;
- pesquisas iterativas;
- loops;
- decisões condicionais;
- múltiplas etapas;
- automações;
- tarefas em background;
- workers;
- execução de processos potencialmente longos.

Os agentes devem ser capazes de usar as ferramentas e a memória disponíveis para produzir resultados
e, quando necessário, atualizar o conhecimento da aplicação.

Esta camada depende de uma infraestrutura de execução adequada e de uma memória de aplicação que possa
ser consultada e atualizada.

---

## Camada 2 — Memória da aplicação

Representa tudo aquilo que o sistema precisa preservar para além de uma única execução ou conversa.

Inclui, conforme necessário:

- dados persistentes da aplicação;
- histórico;
- evidências;
- documentos;
- análises;
- entidades;
- relações;
- estado relevante;
- conhecimento acumulado.

A memória da aplicação é diferente da memória de chat.

A memória de chat trata do contexto de conversas.
A memória da aplicação trata do estado persistente e reutilizável do próprio KIIS.

Esta camada fornece a base para que agentes e funcionalidades superiores possam consultar, atualizar
e reutilizar informações ao longo do tempo.

---

## Camada 1 — Chat

É a interface conversacional e a capacidade básica de interação com o sistema.

Inclui:

- mensagens;
- histórico de conversa;
- streaming;
- tools;
- contexto de conversa;
- sumarização;
- recuperação semântica de mensagens;
- persistência de chats;
- interação com modelos de linguagem.

A Camada 1 é a fundação inicial de interação do usuário, mas não representa, sozinha, a inteligência do KIIS.

Ela deve evoluir de forma que possa servir como uma interface para as capacidades das camadas superiores.

---

## Como usar as camadas para decidir o próximo passo

Quando uma nova task for proposta, use o seguinte processo:

1. Qual camada esta task pretende evoluir?
2. Existe algo significativo dessa camada que já pode ser construído?
3. Quais capacidades das camadas inferiores são necessárias?
4. Alguma dessas capacidades ainda é um gargalo?
5. Se houver um gargalo, devemos trabalhar somente no mínimo necessário para removê-lo.
6. Depois de removido o gargalo, retornar à camada superior e continuar avançando.

Priorize trabalho que:

- aproxime o sistema do objetivo do KIIS;
- desbloqueie capacidades de camadas superiores;
- reduza gargalos reais;
- produza aprendizado arquitetural ou de produto relevante;
- evite infraestrutura prematura.

Não priorize automaticamente tarefas apenas porque pertencem a uma camada inferior.

Uma tarefa técnica ou de infraestrutura pode ser necessária antes das camadas do KIIS avançarem,
mas seu valor deve ser avaliado pelo gargalo que ela remove e pelo caminho que ela desbloqueia.

Exemplo:

A criação de um backend dedicado em Node.js + TypeScript não representa, por si só, avanço em uma
das cinco camadas. Ela é uma tarefa de infraestrutura que remove uma limitação arquitetural do sistema
atual e prepara o terreno para futuras execuções de agentes, workers e automações.

Portanto, ao analisar novas tasks, sempre perguntar:

"Qual é a camada mais alta que consigo atacar agora, e qual é o menor trabalho necessário nas camadas
inferiores para tornar esse ataque possível?"