import { STEPS, onStatus } from "../status.js";
import { parseBrazilianCurrency, validateDocument } from "../validation/invoice.js";

export const PANEL_URL = new URL("./panel.html", import.meta.url).href;

// Liga o formulario ao fluxo. Os dados digitados ficam somente na memoria.
export async function connectPanel(page, startInvoice) {
  let running = false;

  await page.exposeFunction("notaflowStart", (input) => {
    if (running) return { ok: false, field: null, message: "Já existe uma nota em preenchimento." };

    const document = validateDocument(input?.document);
    if (!document) {
      return { ok: false, field: "document", message: "Confira o número: CPF tem 11 dígitos e CNPJ tem 14." };
    }

    const value = parseBrazilianCurrency(input?.value);
    if (value === null || value <= 0) {
      return { ok: false, field: "value", message: "Informe um valor maior que zero, como 120,00." };
    }

    running = true;
    startInvoice(document, value).finally(() => { running = false; });
    return { ok: true };
  });

  onStatus((status) => {
    if (page.isClosed()) return;
    // A aba do portal fica maximizada; traz o painel quando o operador precisa agir.
    if (status.tone === "attention" || status.tone === "error") page.bringToFront().catch(() => {});
    page.evaluate((data) => window.showStatus(data), status).catch(() => {});
  });

  await page.goto(PANEL_URL);
  await page.evaluate((steps) => window.showSteps(steps), STEPS);
}
