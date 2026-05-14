# Agente de Impressão Zebra

Serviço local que envia ZPL **diretamente via TCP** para a impressora — mesma qualidade do SAP/Excel.

## Como usar

### 1. Requisito
Node.js instalado no PC onde a impressora está conectada (https://nodejs.org)

### 2. Iniciar o agente
Abra um terminal na pasta `print-agent` e execute:
```
node server.js
```
Deixe o terminal aberto. O agente fica rodando em segundo plano enquanto você usa o sistema.

### 3. Configurar o IP da impressora no app
Na tela de impressão de etiquetas, clique no ícone de engrenagem (⚙) e informe o IP da impressora (ex: `192.168.1.100`).

### 4. Imprimir
Clique em "Imprimir" normalmente — o app detecta o agente e envia ZPL direto para a impressora.

---

## Como descobrir o IP da impressora

Na impressora Zebra, imprima uma página de configuração segurando o botão **Feed** por 2 segundos com a impressora ligada. O IP aparece na etiqueta impressa.

## Iniciar automaticamente com o Windows

Para não precisar abrir o terminal toda vez, crie um atalho no `shell:startup`:
1. Pressione `Win + R` → `shell:startup`
2. Crie um arquivo `iniciar-agente.bat` com o conteúdo:
```bat
@echo off
node "C:\caminho\para\ETIQUETA\print-agent\server.js"
```
