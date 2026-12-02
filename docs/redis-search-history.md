# Redis: cache de produtos e histórico de pesquisas

## O que foi incluído

- Redis 7 no Docker Compose, limitado a 128 MB de memória e com política LRU para cache.
- Persistência AOF do Redis no volume `redis-data`.
- Cache Redis de listagem, produtos por ID, busca por nome e faixa de preço, com TTL de 5 minutos.
- Invalidação dos caches ao cadastrar, atualizar, desativar ou restaurar produtos.
- Histórico autenticado por usuário no Redis, até 30 termos recentes, com retenção de 180 dias.
- Ao focar a barra de busca, aparecem os últimos termos; clicar reutiliza o termo e realiza a consulta.
- Histórico completo e opção de limpar disponíveis no modal de Perfil.
- Histórico local no navegador como fallback quando backend/Redis não responder e para visitantes.

## Como subir

Na raiz do projeto, executar:

```powershell
docker compose up -d redis mongodb auth products gateway frontend
```

Para rebuildar Products com as novas dependências e classes:

```powershell
docker compose up -d --build products
```

Se necessário, depois recriar o Gateway e frontend:

```powershell
docker compose up -d --build gateway frontend
```

## Testes sugeridos

1. Fazer login no HeCommerce.
2. Pesquisar um produto e confirmar que a pesquisa é registrada.
3. Clicar na barra de busca vazia: pesquisas recentes devem aparecer.
4. Clicar em um termo recente e verificar se a busca é repetida.
5. Abrir Perfil e verificar o histórico completo e a opção Limpar.
6. Pesquisar com um segundo usuário e confirmar que os históricos são separados.
7. Repetir uma consulta e observar os logs do Products/Redis; cache de produtos expira em cinco minutos.
8. Alterar um produto no painel administrativo e confirmar que caches são invalidados.

## Observações

O histórico Redis exige usuário autenticado. Visitantes usam histórico local do navegador. O cache Redis é compartilhado por todas as instâncias do microsserviço Products. A compilação Gradle não foi validada nesta preparação porque o wrapper precisou baixar Gradle 9.7.1 e o ambiente de trabalho não tinha acesso à internet.
