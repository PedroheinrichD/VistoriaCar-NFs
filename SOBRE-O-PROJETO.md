# NotaFlow

O NotaFlow preenche a nota fiscal de serviço (NFS-e) de cada vistoria no Portal Nacional. O operador informa só o CPF ou CNPJ do cliente e o valor. O programa faz o resto do preenchimento e para antes da emissão, para conferência.

## O problema

Cada vistoria veicular exige uma NFS-e. No portal, isso significa entrar com o certificado digital e passar por três abas de formulário antes de emitir.

Quase tudo que se digita nessas abas é igual em todas as notas: município, códigos do serviço, descrição, regime tributário e retenção do ISSQN. De uma vistoria para outra, mudam o cliente, o valor e a data.

Digitar tudo de novo a cada nota:

- toma tempo com informação que nunca muda;
- aumenta a chance de erro de digitação em um documento fiscal.

## A solução

Os dados fixos ficam salvos em um arquivo de configuração. A data é a do dia. O operador digita os dois dados que faltam, e o programa preenche o portal como uma pessoa faria.

| Etapa | Quem faz |
| --- | --- |
| Informar CPF/CNPJ e valor | Operador |
| Entrar no portal com o certificado digital | NotaFlow |
| Preencher Pessoas, Serviço e Valores | NotaFlow |
| Avançar entre as abas | NotaFlow |
| Conferir a nota | Operador |
| Emitir a nota | Operador |

## Como usar

1. Dê dois cliques em **NotaFlow** na Área de Trabalho.
2. Informe o CPF ou CNPJ do cliente e o valor da vistoria.
3. Clique em **Preencher nota** e acompanhe as etapas no painel.
4. Quando o portal chegar em **Emitir NFS-e**, confira cliente, serviço e valor.
5. Se estiver tudo certo, emita a nota no navegador.

O painel fica livre para a próxima nota, que abre em outra aba. A janela preta que abre junto pode ser minimizada, mas não fechada.

## O que o programa confere

- **CPF e CNPJ:** valida os dígitos verificadores antes de abrir o portal.
- **Valor:** aceita formatos como `120,00`, `120.50` e `1.200,50`. Depois de preencher, compara o campo do portal com o valor informado e para se houver diferença.
- **Retenção do ISSQN:** confirma que a opção "Não" ficou marcada.
- **Recusa do portal:** se uma aba não avançar, o painel mostra os avisos encontrados. O operador corrige no navegador, clica em **Avançar** e o programa continua.

## Segurança

- O programa nunca emite a nota. A emissão é sempre uma decisão do operador.
- Senhas e certificados não são lidos nem guardados. O certificado é o que já está instalado no Windows.
- CPF, CNPJ e valor não são gravados em arquivo pelo NotaFlow.
- O Chrome abre em um perfil só do NotaFlow, separado do perfil de uso diário.

## Limites

- Funciona em Windows, com Google Chrome e Node.js instalados.
- Usa sempre o primeiro certificado da lista. Com mais de um certificado válido, é preciso conferir qual aparece primeiro.
- Está configurado para um único tipo de serviço, a vistoria de identificação veicular, com retenção do ISSQN sempre em "Não".
- Depende das telas do Portal Nacional. Se o portal mudar, o programa pode precisar de ajuste.
- Não substitui a conferência fiscal. Mudanças de código, regime ou regra municipal precisam ser atualizadas na configuração.

## Tecnologia

O NotaFlow é um programa local em Node.js. Ele usa o Playwright para controlar o Chrome e um script PowerShell para confirmar o certificado na janela do Chrome. Não usa servidor nem banco de dados.

| Arquivo | Função |
| --- | --- |
| `NotaFlow.cmd` | Abre o programa com dois cliques |
| `src/panel/` | Painel com os dois campos e o andamento |
| `src/browser/` | Abertura do Chrome, login e preenchimento do portal |
| `src/validation/` | Validação de CPF, CNPJ e valor |
| `src/config/service.json` | Dados fixos do serviço e da empresa |
