# Cada centavo

Controle financeiro pessoal em português. Você escreve do seu jeito e o app separa valor, categoria e data.

```
10 na coca, 50 no almoço
ontem 30 uber
recebi 1500 de salário
guardei 200 na caixinha
contas fixas: luz 300, internet 100
assinaturas: netflix 40, spotify 20
parcela do celular 3/12 de 150
```

Mostra entradas, gastos, dinheiro guardado e sobra do mês, com meta de economia, limite por categoria, contas fixas, parcelas e visão do ano.

Há duas versões:

| | No Claude (recomendada) | No navegador |
|---|---|---|
| Arquivo | `claude/index.html` | `index.html` |
| Celular e computador com os mesmos dados | Sim | Não |
| Precisa de | Conta Claude com plano pago, para salvar | Nada |

## Usar com o seu Claude

Abra uma conversa nova no Claude, conectado à **sua** conta, e mande:

> Leia o repositório https://github.com/ErickSantana10/cada-centavo, siga o arquivo CLAUDE.md e crie o app Cada centavo como um artefato privado na minha conta.

O Claude cria uma cópia só sua, que começa vazia. Os lançamentos ficam na sua conta, em uma área privada, e ninguém que tenha este repositório consegue vê-los. Depois, é só pedir mudanças na mesma conversa.

Se o Claude não conseguir abrir o link, baixe `claude/index.html` e `CLAUDE.md` daqui e anexe os dois na conversa.

**No iPhone:** abra o link do artefato no Safari e toque em Compartilhar > Adicionar à Tela de Início.

## Usar no navegador, sem Claude

### Onde ficam os dados

Só no navegador de quem usa. Não há conta, servidor nem envio de lançamentos. A única chamada externa é a da fonte, no Google Fonts.

- Cada aparelho tem os próprios dados. Eles não sincronizam entre celular e computador.
- Limpar os dados do navegador apaga tudo. Use **Fazer backup** de vez em quando e guarde o arquivo.
- Para passar para outro aparelho, faça o backup em um e use **Restaurar** no outro. Restaurar substitui o que estiver lá.

### Como abrir

**No computador:** baixe o projeto (Code > Download ZIP), extraia e abra `index.html`.

**No celular:** o app precisa de um endereço na internet. Com GitHub Pages:

1. Faça um fork deste repositório.
2. No seu fork, abra Settings > Pages.
3. Em "Branch", escolha `main` e `/ (root)` e salve.
4. Abra o endereço que aparecer. No iPhone, use o Safari e toque em Compartilhar > Adicionar à Tela de Início.

Instale na tela de início antes de começar a anotar, porque o ícone e o Safari podem guardar dados separados.

### Importar extrato

Toque em **Importar extrato** e escolha um ou mais arquivos OFX ou CSV do banco ou do cartão. No Android, com o app instalado, também dá para compartilhar o arquivo direto do app do banco.

- Cada lançamento entra no mês da própria data.
- Importar de novo não duplica, e o que você excluiu não volta.
- Contas que se repetem por três meses são sugeridas como contas fixas.
- Aplicação, resgate e pagamento de fatura ficam de fora.

Testes: `node --test`.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `claude/index.html` | App completo para o Claude |
| `CLAUDE.md` | Instruções para o Claude criar o artefato |
| `index.html` | App completo para o navegador |
| `armazenamento.js` | Na versão do navegador, salva no navegador, faz e restaura backup |
| `extrato.js` | Lê extratos e evita duplicados |
| `sw.js` | Faz o app abrir sem internet e recebe arquivos compartilhados |
| `manifest.webmanifest` | Nome e ícone ao instalar |

Para mudar categorias e palavras reconhecidas, edite a lista `CATS` na versão que você usa.
