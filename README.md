# E-Sports Readers — shell

Host de uma federação de micro frontends construída com
[Native Federation](https://github.com/angular-architects/module-federation-plugin).
Este repositório é só a casca: barra superior, menu lateral, seletor de fuso e
roteamento. Cada jogo vem de um repositório próprio, carregado em runtime.

Micro frontends publicados hoje:

| Remote | Repositório | Porta em dev |
| --- | --- | --- |
| `esr-valorant` | [esr-valorant](https://github.com/jcmagalhaess/esr-valorant) | 4300 |

Jogos e seções sem micro frontend publicado caem num placeholder em vez de
virarem clique morto.

## Requisitos

Node **24.x** — a versão exata está no `.nvmrc`, e o `engines` do
`package.json` é o que a Vercel usa para escolher o Node do build. O Angular 22
exige `^22.22.3 || ^24.15.0 || >=26.0.0`, então um Node abaixo disso falha na
instalação, não no build.

```bash
nvm use      # lê o .nvmrc
npm ci
```

## Rodando em desenvolvimento

O shell sozinho **não** renderiza nenhum jogo: ele busca o remote pelo
manifesto e a rota `/valorant` falha se não houver ninguém em `:4300`. Suba os
dois, em terminais separados:

```bash
# no repositório esr-valorant
npm start          # :4300

# aqui
npm start          # :4200
```

O manifesto que liga os dois é escolhido por ambiente:

- `public/federation.manifest.json` → dev, aponta para `localhost:4300`
- `public/federation.manifest.prod.json` → produção, aponta para a URL do remote

Trocar de ambiente é `fileReplacements` em `angular.json`, não código.

## Build e testes

```bash
npm run build      # dist/esports-readers/browser
npm test
```

## Deploy

A Vercel lê o `vercel.json` da raiz, que fixa o comando de build e o diretório
de saída — a saída do Angular fica em `dist/<projeto>/browser`, e não em
`dist/<projeto>`. O mesmo arquivo reescreve rotas sem extensão para
`index.html`, de modo que um link direto como `/valorant/ranking` abra em vez de
404. Caminhos com extensão ficam de fora da regra, para que um chunk ausente
continue devolvendo 404 em vez de HTML.

O remote precisa responder com `Access-Control-Allow-Origin`, já que o shell
importa os módulos dele de outra origem. Isso está declarado no `vercel.json`
do `esr-valorant`.

## Uma restrição que não dá para ignorar

O Native Federation só deduplica um pacote compartilhado quando as versões
batem **exatamente** nos dois lados. Com um descasamento, o remote carrega a
própria cópia do `@angular/core` e a injeção quebra na fronteira — silenciosamente,
sem erro de build. Na prática: subir o Angular aqui exige subir o Angular no
`esr-valorant` no mesmo passo.
