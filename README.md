# VistoriaCar-NFs

## NotaFlow - fluxo inicial

Aplicação local para preencher assistidamente a primeira página da emissão da NFS-e.

### Executar

Dê dois cliques em `NotaFlow.cmd`. Na primeira vez, ele instala o que falta. Pelo terminal: `npm install` e `npm start`.

Requer Node.js e Google Chrome instalados.

1. No painel, informe o CPF ou CNPJ do tomador e o valor da vistoria.
2. O programa entra em **Acesso com Certificado Digital** com o primeiro certificado da lista, preenche **Pessoas**, **Serviço** e **Valores** (retenção do ISSQN = Não) e clica em **Avançar** em cada aba.
3. Confira a nota no navegador e emita por lá. O painel fica livre para a próxima nota.

Se a seleção automática do certificado falhar, selecione-o no navegador; o programa aguarda por até 10 minutos.
O programa para na tela **Emitir NFS-e**. A revisão e a emissão são manuais.
Se o portal recusar alguma aba, corrija no navegador e clique em **Avançar**; o programa retoma na aba seguinte.

O programa não:

- lê ou armazena senhas, certificados ou chaves;
- contorna CAPTCHA ou autenticação;
- emite ou confirma a NFS-e.

### Perfil do Chrome

O NotaFlow usa um perfil próprio do Chrome, em `%LOCALAPPDATA%\NotaFlow\chrome`. O Chrome não permite automação no perfil do uso diário.
