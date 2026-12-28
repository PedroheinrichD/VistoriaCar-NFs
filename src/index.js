import { readFile } from "node:fs/promises";
import { launchChrome, setWindow } from "./browser/chrome.js";
import { fillInvoice } from "./browser/portal.js";
import { PANEL_URL, connectPanel } from "./panel/panel.js";
import { report } from "./status.js";

function describeError(error, page) {
  if (page?.isClosed()) return "A aba do portal foi fechada antes do fim.";
  if (/net::ERR_/.test(error.message)) return "Não consegui abrir o portal. Confira a internet e tente de novo.";
  // O Playwright anexa um registro tecnico depois da primeira linha.
  console.error(error);
  return error.message.split("\n")[0];
}

try {
  const config = JSON.parse(await readFile(new URL("./config/service.json", import.meta.url), "utf8"));
  const context = await launchChrome(PANEL_URL);

  // Fechar todas as janelas do NotaFlow encerra o programa.
  context.on("close", () => process.exit(0));

  const panel = context.pages()[0] ?? await context.waitForEvent("page");
  await setWindow(panel, { width: 460, height: 700 });

  await connectPanel(panel, async (document, serviceValue) => {
    // Cada nota usa sua propria aba; a anterior continua aberta para conferencia.
    let page;
    try {
      page = await context.newPage();
      await setWindow(page, { windowState: "maximized" });
      await fillInvoice(page, config, document, serviceValue);
    } catch (error) {
      report(`O preenchimento parou. ${describeError(error, page)}`, { tone: "error" });
    }
  });
} catch (error) {
  console.error(`\nO NotaFlow não abriu: ${error.message}`);
  process.exit(1);
}
