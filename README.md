# HeCommerce

Aplicação de e-commerce com catálogo de produtos, autenticação, pedidos, pagamentos simulados e notificações. O frontend em React acessa os microsserviços Spring Boot por meio de um API Gateway. O projeto usa MongoDB, PostgreSQL, Redis e Apache Kafka.

## Executar localmente

Com o Docker em execução e o Docker Compose v2 instalado, rode na raiz do repositório:

```bash
docker compose up --build -d
```

A primeira execução precisa de acesso à internet para baixar imagens e dependências. Quando os serviços estiverem prontos, abra a [loja](http://localhost:5173) ou consulte o [catálogo pela API](http://localhost:8080/api/products).

## Comandos úteis

| Ação | Comando |
|---|---|
| Ver o estado dos serviços | `docker compose ps` |
| Acompanhar os logs do gateway | `docker compose logs -f gateway` |
| Encerrar o ambiente e manter os dados nos volumes | `docker compose down` |
