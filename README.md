# VistoriaCar-NFs

## NotaFlow - fluxo inicial

Aplicação local para preencher assistidamente a primeira página da emissão da NFS-e.

### Executar

```powershell
npm install
npx playwright install
npm start
```

O navegador será aberto no portal. Realize o login manualmente e selecione o certificado.
O programa aguarda o dashboard e inicia o preenchimento da aba **Pessoas**.

O programa não:

- informa senha ou certificado;
- contorna CAPTCHA ou autenticação;
- emite ou confirma a NFS-e;
- avança para a próxima aba sem revisão humana.