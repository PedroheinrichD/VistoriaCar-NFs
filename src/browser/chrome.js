import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

// O Chrome bloqueia automacao na pasta de perfis do uso diario (desde a versao 136).
// Por isso o NotaFlow mantem um perfil proprio, reaproveitado em todas as execucoes.
const PROFILE_DIR = join(process.env.LOCALAPPDATA ?? homedir(), "NotaFlow", "chrome");

export async function launchChrome(startUrl) {
  try {
    // channel "chrome" usa o Google Chrome instalado no computador.
    return await chromium.launchPersistentContext(PROFILE_DIR, {
      channel: "chrome",
      headless: false,
      viewport: null,
      // O Playwright desliga a protecao do Chrome por padrao; aqui ela fica ligada.
      chromiumSandbox: true,
      args: [`--app=${startUrl}`],
    });
  } catch (error) {
    if (/is not found at|executable doesn't exist/i.test(error.message)) {
      throw new Error("Google Chrome não encontrado. Instale o Chrome e abra o NotaFlow novamente.");
    }
    if (/existing browser session|ProcessSingleton|already in use/i.test(error.message)) {
      throw new Error("O NotaFlow já está aberto. Use a janela que está aberta ou feche-a antes de abrir outra.");
    }
    throw error;
  }
}

export async function setWindow(page, bounds) {
  const session = await page.context().newCDPSession(page);
  try {
    const { windowId } = await session.send("Browser.getWindowForTarget");
    await session.send("Browser.setWindowBounds", { windowId, bounds });
  } catch {
    // Tamanho da janela e so apresentacao; nao interrompe o fluxo.
  } finally {
    await session.detach().catch(() => {});
  }
}
