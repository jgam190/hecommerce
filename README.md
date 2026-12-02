# HeCommerce — inicialização do ambiente

Este guia descreve como iniciar o ambiente local com Docker e validar o fluxo
Products → Orders → Kafka através do Gateway.

## Pré-requisitos

- Docker com Docker Compose v2 (comando `docker compose`). No Windows, use o
  Docker Desktop com WSL2 e clone o repositório dentro do WSL.
- `curl` para os testes das APIs. No Windows, use o Git Bash ou o WSL (veja a
  nota na seção 2).
- Acesso à internet na primeira execução: as imagens baixam dependências do
  Docker Hub, do Gradle, do Maven Central e do npm.
- Recomenda-se pelo menos 8 GB de memória disponíveis para o Docker ao iniciar
  toda a pilha de aplicações, bancos e monitoramento.
- Portas livres no computador: `8080`, `8081`, `8082`, `8083`, `8085`, `5173`,
  `9090` e `3000` (aplicações e observabilidade) e `5432`, `27018` e `9092`
  (infraestrutura).

Java e Node.js **não** são necessários: os serviços são compilados dentro das
imagens Docker.

Confira as versões:

```bash
docker --version
docker compose version
```

## 1. Iniciar o ambiente

Clone o repositório e, na raiz dele, construa as imagens e inicie os serviços e
dependências:

```bash
git clone https://github.com/jgam190/hecommerce.git
cd hecommerce
docker compose up --build -d
```

Na primeira execução o build leva vários minutos, pois cada serviço baixa o
Gradle e suas dependências. Confira o estado dos containers:

```bash
docker compose ps
```

Aguarde os serviços com healthcheck aparecerem como `healthy`. Notifications
não tem healthcheck configurado; confira seus logs para confirmar que iniciou.
O Compose inicia os bancos e Kafka antes dos serviços que dependem deles,
Notifications após Orders e Gateway antes do frontend. Se algum serviço ficar
`unhealthy` ou não subir, consulte os logs:

```bash
docker compose logs -f orders
```

Para consultar logs de Notifications:

```bash
docker compose logs -f notifications
```

Portas disponíveis no computador (acessíveis apenas a partir da própria
máquina):

| Serviço    | Endereço                |
|------------|-------------------------|
| Gateway    | `http://localhost:8080` |
| Products   | `http://localhost:8081` |
| Orders     | `http://localhost:8082` |
| Auth       | `http://localhost:8083` |
| Notifications | `http://localhost:8085` |
| Frontend   | `http://localhost:5173` |
| Prometheus | `http://localhost:9090` |
| Grafana    | `http://localhost:3000` |
| PostgreSQL | `localhost:5432`        |
| MongoDB    | `localhost:27018`       |
| Kafka      | `localhost:9092`        |

O MongoDB usa a porta interna `27017` entre containers; `27018` é a porta
publicada no host.

Se o Docker informar que uma porta já está em uso, encerre o programa que a
ocupa ou altere apenas o número do lado esquerdo do mapeamento no
`docker-compose.yml` (por exemplo, `"127.0.0.1:5433:5432"`). Para descobrir
quem usa a porta:

```bash
# Linux e macOS
lsof -i :5432

# Windows (PowerShell ou cmd)
netstat -ano | findstr :5432
```

## 2. Verificar Products através do Gateway

O Gateway recebe as chamadas na porta `8080` e encaminha `/api/products` ao
serviço Products:

```bash
curl -i http://localhost:8080/api/products
```

Uma resposta `200 OK` com uma lista JSON confirma o encaminhamento. Se a lista
estiver vazia, crie um produto de teste:

```bash
curl -i -X POST http://localhost:8080/api/products \
  -H 'Content-Type: application/json' \
  --data-raw '{
    "nome": "Produto para teste integrado",
    "descricao": "Produto criado para validar o fluxo de pedidos",
    "preco": 12.50,
    "estoque": 5,
    "ativo": true,
    "categoria": "Teste",
    "emoji": "📦"
  }'
```

O resultado esperado é `201 Created`. Copie o `id` do produto retornado; ele
será usado no teste de Orders.

> Em comandos com várias linhas, cada `\` precisa ser o último caractere da
> linha, sem espaços depois dele. Também é possível colar todo o comando em uma
> única linha.
>
> No Windows, prefira o Git Bash ou o WSL, onde os comandos funcionam como
> estão. No PowerShell, `curl` é um apelido de outro comando: use `curl.exe`,
> escreva o comando em uma única linha e coloque o JSON em um arquivo, por
> exemplo `curl.exe -i -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" --data "@pedido.json"`.

## 3. Verificar Orders

Crie um pedido pelo Gateway, substituindo `ID_DO_PRODUTO` pelo identificador
copiado da resposta de Products. Use `CLI-001` como `userId` para que a
notificação também corresponda ao identificador consultado atualmente pelo
frontend:

```bash
curl -i -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  --data-raw '{
    "userId": "CLI-001",
    "items": [
      {
        "productId": "ID_DO_PRODUTO",
        "quantity": 1
      }
    ]
  }'
```

O esperado é `201 Created`, com o pedido, total e status `PENDING` na resposta.
Orders consulta Products para validar o item e obter seu preço; em seguida,
persiste o pedido no PostgreSQL e publica um evento no Kafka.

Consulte os pedidos do usuário de teste:

```bash
curl -i http://localhost:8080/api/orders/user/CLI-001
```

Para consultar um pedido individual, use o `id` retornado na criação:

```bash
curl -i http://localhost:8080/api/orders/ID_DO_PEDIDO
```

## 4. Verificar o evento Kafka

Confirme que o tópico foi criado quando Orders iniciou:

```bash
docker compose exec kafka /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server kafka:9092 \
  --list
```

Confira detalhes do tópico:

```bash
docker compose exec kafka /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server kafka:9092 \
  --describe \
  --topic pedido-criado-topic
```

Em um terminal, inicie um consumidor:

```bash
docker compose exec kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server kafka:9092 \
  --topic pedido-criado-topic \
  --from-beginning
```

Em outro terminal, crie um pedido pelo Gateway usando o comando da seção
anterior. O consumidor deve exibir uma mensagem JSON com `orderId`,
`clienteId`, `status` e `valorTotal`. Use `Ctrl+C` para encerrar o consumidor.
Ele lê mensagens existentes e novas; compare `clienteId` e `orderId` para
identificar o pedido deste teste.

## 5. Verificar Notifications e a notificação no frontend

Deixe os logs de Notifications abertos em um terminal:

```bash
docker compose logs -f notifications
```

Em outro terminal, crie um novo pedido usando o comando da seção Orders. O
serviço deve registrar `[NOTIFICAÇÃO] Processando evento do Pedido ID` e os
dados do pedido.

Consulte a lista de notificações pelo Gateway:

```bash
curl -i http://localhost:8080/api/notifications/cliente/CLI-001
```

Ou diretamente no serviço Notifications:

```bash
curl -i http://localhost:8085/notifications/cliente/CLI-001
```

O esperado é `200 OK` com a notificação do pedido. Com o frontend aberto,
clique no sino; a lista é consultada periodicamente e pode levar alguns
segundos para atualizar. Notifications mantém a lista somente em memória:
reiniciar ou recriar o container apaga as notificações, mas não apaga os
pedidos armazenados no PostgreSQL nem os produtos no MongoDB.

## 6. Abrir o frontend

Com os serviços em execução, abra:

```text
http://localhost:5173
```

O frontend consulta a vitrine de produtos por meio do proxy para o Gateway. O
checkout visual ainda não cria pedidos; para testar a criação, use o `curl` da
seção Orders.

O build/login do Auth atual ainda impede validar o fluxo completo de
autenticação pelo frontend; veja a observação da seção 1. Os testes de
Products, Orders e Notifications podem ser feitos pelas APIs descritas acima.

## 7. Observabilidade

O Compose principal inicia Prometheus, Grafana, Elasticsearch, Logstash e
Kibana junto aos microsserviços. As interfaces são publicadas apenas em
`localhost`. O Elasticsearch está sem autenticação e deve ser usado somente
neste ambiente local.

O usuário inicial do Grafana é `admin`. A senha padrão `admin` serve apenas
para desenvolvimento; defina `GRAFANA_ADMIN_PASSWORD` no ambiente antes de
subir o Compose para usar outra senha. O datasource Prometheus, o dashboard
HeCommerce e as regras de alerta são provisionados automaticamente.

Confira os alvos de coleta em `http://localhost:9090/targets`. Gateway, Auth,
Products, Orders e Notifications devem aparecer como `UP`. Os endpoints
Actuator podem ser consultados diretamente, por exemplo:

```bash
curl -fsS http://localhost:8083/actuator/health
curl -fsS http://localhost:8082/actuator/prometheus | head
```

Abra o dashboard **HeCommerce - Observabilidade** no Grafana para consultar
disponibilidade, requisições, erros HTTP, latência p95, memória e CPU, além dos
contadores de pedidos e notificações. As regras ficam em **Alerting > Alert
rules**; esta configuração não envia notificações externas.

Os logs dos serviços são exibidos no console do Docker e podem ser consultados
com `docker compose logs`; Prometheus e Grafana permanecem disponíveis para
métricas e dashboards.

Para validar a indisponibilidade, pare temporariamente Products e confira a
regra de serviço indisponível no Grafana após a janela de avaliação; depois
restaure o serviço:

```bash
docker compose stop products
docker compose start products
```

O módulo `monitoramento` também pode ser iniciado isoladamente, sem conflitar
com as portas do Compose principal. Ele fica em `http://localhost:8084`, com
Prometheus em `http://localhost:9091` e Grafana em `http://localhost:3001`:

```bash
docker compose -f monitoramento/docker-compose.yml up --build -d
```

## 8. CI/CD com GitHub Actions

O workflow `CI/CD` executa em pull requests destinados a `main` e em pushes
para `main`. Ele valida o Compose, executa `build` e testes dos serviços Auth,
Products, Orders, Gateway e Notifications, e roda `npm ci`, lint e build do
frontend.

Depois de um push em `main`, se todas as validações passarem, o workflow também
constrói e publica as imagens no GitHub Container Registry (GHCR):

- `ghcr.io/jgam190/hecommerce-auth`
- `ghcr.io/jgam190/hecommerce-products`
- `ghcr.io/jgam190/hecommerce-orders`
- `ghcr.io/jgam190/hecommerce-gateway`
- `ghcr.io/jgam190/hecommerce-notifications`
- `ghcr.io/jgam190/hecommerce-frontend`

Cada imagem recebe a tag `main` e uma tag imutável `sha-<commit>`. A publicação
usa o `GITHUB_TOKEN` do workflow com permissão de escrita em packages; pull
requests não publicam imagens. A visibilidade e as permissões de leitura das
imagens são controladas nas configurações de cada pacote no GitHub. Este
workflow não faz deploy automático.

## 9. Encerrar o ambiente

Para parar e remover os containers sem apagar os dados persistidos nos volumes:

```bash
docker compose down
```

Para iniciar novamente depois:

```bash
docker compose up -d
```

Depois de atualizar o código (por exemplo, com `git pull`), reconstrua as
imagens ao iniciar:

```bash
docker compose up --build -d
```

Para apagar também os dados (produtos, pedidos, mensagens do Kafka e histórico
do Prometheus) e começar do zero:

```bash
docker compose down -v
```

Use esse comando também se alterar a variável `POSTGRES_PASSWORD`: o volume do
PostgreSQL mantém a senha antiga e o Orders deixaria de autenticar.
