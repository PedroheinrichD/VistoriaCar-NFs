# VistoriaCar-NFs

## NotaFlow - fluxo inicial

Aplicação local para preencher assistidamente a primeira página da emissão da NFS-e.

### Executar

```powershell
npm install
npm start
```

Requer o Google Chrome instalado. O Chrome será aberto no portal e o programa entra em **Acesso com Certificado Digital** com o primeiro certificado da lista.
Se a seleção automática falhar, selecione o certificado no navegador; o programa aguarda por até 10 minutos.
O programa aguarda o dashboard e inicia o preenchimento da aba **Pessoas**.
Em seguida clica em **Avançar** e preenche as abas **Serviço** e **Valores** (valor da operação e retenção do ISSQN = Não).
O programa para na tela **Emitir NFS-e**. A revisão e a emissão são manuais.
Se o portal recusar alguma aba, corrija no navegador e clique em **Avançar**; o programa retoma na aba seguinte.

O programa não:

- lê ou armazena senhas, certificados ou chaves;
- contorna CAPTCHA ou autenticação;
- emite ou confirma a NFS-e.