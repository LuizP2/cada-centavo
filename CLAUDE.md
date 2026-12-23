# Cada centavo: instruções para o Claude

App de controle financeiro pessoal em português, em um único arquivo HTML.

## Criar o artefato

1. Leia `claude/index.html`. É a versão feita para rodar como artefato. O `index.html` da raiz é outra versão, só para navegador.
2. Crie um artefato novo e privado, com o conteúdo desse arquivo sem alterações e o título "Cada centavo".
3. Declare estas capacidades: `{"db": {}, "user": {}, "downloads": {}, "ui": {"claims": "all"}}`. Se `ui` não for aceita na criação, declare depois. Sem `db` e `user`, nada é salvo.
4. Não crie lançamentos de exemplo: o app começa vazio.

## Dados

Tudo fica em `data/users/<id da pessoa>/`, privado por pessoa. Valores em centavos.

- `lists/m-AAAA-MM/<id>`: lançamentos do mês: `d` descrição, `v` valor, `t` tipo (`g` gasto, `e` entrada, `s` guardado), `c` categoria, `dt` data.
- `lists/fixos/<id>`: contas fixas e parcelas: `dia`, `ini` e `fim` (AAAA-MM), `p` parcela em `ini`, `n` total de parcelas, `raiz` conta original quando o valor mudou.
- `config`: `meta`, `lim` limites por categoria, `regras` categorias aprendidas.

Um lançamento `fx-<raiz>` dentro de um mês substitui a conta fixa só naquele mês. Com `pula: true`, ela não aparece.

## Ao alterar o app

Mantenha esses caminhos e campos, ou converta os dados existentes, para não perder lançamentos.
