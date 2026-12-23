# NotaFlow

**Automatizador de preenchimento de NFS-e --- Portal Nacional**

## 1. Visão geral

NotaFlow é uma ferramenta local desenvolvida em Node.js para automatizar
etapas repetitivas do preenchimento de Notas Fiscais de Serviço
Eletrônicas (NFS-e) no Portal Nacional.

O sistema reutiliza informações fixas do prestador e do serviço,
solicitando apenas os dados que variam a cada vistoria, como CPF do
tomador e valor do serviço.

**Objetivo:** reduzir digitação manual, acelerar o preenchimento e
diminuir erros operacionais.

> O NotaFlow não deve emitir notas automaticamente nesta primeira
> versão. A conferência dos dados e a confirmação final permanecem sob
> responsabilidade do operador.

## 2. Problema que resolve

Em cada vistoria, é necessário emitir uma NFS-e. Parte dos campos
permanece igual entre as notas, enquanto alguns dados mudam conforme o
cliente e o serviço.

O preenchimento repetitivo consome tempo e aumenta a possibilidade de
erros de digitação.

## 3. Solução proposta

1.  Operador inicia o NotaFlow.
2.  O programa abre o Portal Nacional NFS-e em um navegador.
3.  Operador realiza o login manualmente.
4.  Operador informa os dados variáveis da vistoria.
5.  NotaFlow preenche os campos configurados.
6.  Operador revisa todos os dados no portal.
7.  Operador confirma manualmente a emissão.
8.  O programa pode, em etapa futura, registrar o resultado da operação.

## 4. Escopo inicial (MVP)

### Incluído

-   Abrir o Portal Nacional NFS-e usando navegador automatizado.
-   Manter login manual, sem armazenar senha ou certificado.
-   Carregar dados fixos de configuração.
-   Solicitar CPF do tomador e valor do serviço.
-   Preencher campos previamente identificados.
-   Interromper o fluxo antes da emissão para revisão humana.
-   Exibir erros de automação de forma compreensível.

### Fora do escopo inicial

-   Emissão automática sem revisão.
-   Armazenamento de senhas, certificados digitais ou chaves privadas.
-   Contorno de CAPTCHA, autenticação ou mecanismos de segurança.
-   Coleta de dados de outros contribuintes.
-   Integração com sistemas externos não autorizados.
-   Dashboard web, múltiplos usuários ou banco de dados.

## 5. Stack tecnológica

  Tecnologia     Responsabilidade
  -------------- ------------------------------------------
  Node.js        Executar a aplicação local
  JavaScript     Implementar regras e fluxo
  Playwright     Automatizar navegador e preencher campos
  npm            Gerenciar dependências e scripts
  JSON           Armazenar configurações não sensíveis
  Git e GitHub   Versionamento e documentação

### Dependências previstas

-   `playwright`: automação do navegador.
-   `zod` (opcional): validação dos dados informados pelo operador.

Não é necessário Express, React, Next.js ou MySQL no MVP. A aplicação
pode começar como um programa de linha de comando.

## 6. Dados

### Configurações fixas

Exemplos de informações que poderão ser configuradas, após confirmação
dos campos reais do portal:

-   Descrição padrão do serviço.
-   Informações recorrentes do serviço.
-   Outras opções permitidas e constantes entre as emissões.

Esses dados devem ser conferidos com a empresa e com as regras fiscais
aplicáveis. Não presumir códigos, alíquotas ou enquadramentos
tributários.

### Dados variáveis por emissão

-   CPF do tomador.
-   Valor do serviço.

Outros campos variáveis poderão ser adicionados após análise da tela
real de emissão.

## 7. Estrutura inicial sugerida

``` text
notaflow/
├── src/
│   ├── browser/
│   │   └── portal.js
│   ├── config/
│   │   └── service.json
│   ├── prompts/
│   │   └── collect-data.js
│   ├── validation/
│   │   └── invoice.js
│   └── index.js
├── .gitignore
├── package.json
└── README.md
```

A estrutura poderá mudar conforme o projeto evoluir. Não incluir CPF
real, credenciais ou dados de clientes no repositório.

## 8. Etapas de desenvolvimento

### Etapa 1 --- Preparação

-   Criar projeto Node.js.
-   Instalar Playwright.
-   Abrir o navegador.
-   Acessar o Portal Nacional NFS-e.
-   Realizar login manual.

### Etapa 2 --- Reconhecimento da tela

-   Acessar fluxo de nova NFS-e.
-   Identificar campos e elementos.
-   Entender navegação e validações.
-   Confirmar quais campos são realmente constantes.

### Etapa 3 --- Entrada e validação

-   Solicitar CPF e valor.
-   Validar formato do CPF.
-   Validar valor numérico e positivo.
-   Carregar configurações fixas.

### Etapa 4 --- Preenchimento automatizado

-   Localizar campos por seletores estáveis.
-   Preencher informações fixas.
-   Preencher informações variáveis.
-   Tratar campos obrigatórios e mensagens de erro.

### Etapa 5 --- Revisão e segurança

-   Pausar antes da emissão.
-   Mostrar instrução para conferência.
-   Exigir confirmação humana diretamente no portal.
-   Verificar resultado somente depois da ação do operador.

## 9. Segurança e cuidados

-   Login e autenticação devem permanecer sob controle do operador.
-   Não salvar senhas, certificados digitais ou chaves privadas.
-   Não registrar CPF completo em logs.
-   Evitar persistir dados pessoais; se necessário, definir finalidade,
    acesso e prazo de retenção.
-   Não versionar arquivos com dados reais.
-   Respeitar termos, políticas e mecanismos de segurança do Portal
    Nacional NFS-e.
-   Não tentar contornar CAPTCHA, bloqueios ou autenticação.
-   Confirmar manualmente tomador, valor, descrição e demais dados
    fiscais antes de emitir.
-   A automação não substitui conferência fiscal nem validação das
    regras do município e do prestador.

## 10. Critérios de conclusão do MVP

O MVP será considerado funcional quando:

-   Abrir o portal corretamente.
-   Permitir login manual.
-   Receber CPF e valor.
-   Preencher os campos configurados sem trocar os dados.
-   Apresentar a tela pronta para conferência.
-   Não emitir a nota sem ação manual do operador.
-   Tratar falhas sem repetir ou submeter operações automaticamente.

## 11. Próximo passo

Obter uma captura da tela de emissão de nova NFS-e, ocultando CPF, CNPJ,
valores identificáveis e quaisquer outros dados pessoais.

Com a tela disponível, identificar os campos reais e validar o fluxo
antes de escrever a automação de preenchimento.
