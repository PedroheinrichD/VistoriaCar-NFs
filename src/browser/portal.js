import { chromium } from "playwright";
import { existsSync } from "node:fs";

const LOGIN_URL = "https://www.nfse.gov.br/EmissorNacional/Login?ReturnUrl=%2fEmissorNacional%2fDashboard";
const DASHBOARD_URL = "https://www.nfse.gov.br/EmissorNacional/Dashboard";
const PEOPLE_URL = "https://www.nfse.gov.br/EmissorNacional/DPS/Pessoas";

function findEdgeExecutable() {
  const candidates = [
    process.env.PROGRAMFILES
      ? `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`
      : "",
    process.env["PROGRAMFILES(X86)"]
      ? `${process.env["PROGRAMFILES(X86)"]}\\Microsoft\\Edge\\Application\\msedge.exe`
      : "",
  ].filter(Boolean);

  return candidates.find(existsSync);
}

async function findVisibleInput(page, namePatterns) {
  for (const pattern of namePatterns) {
    const byLabel = page.getByLabel(pattern, { exact: false }).filter({ visible: true });
    if (await byLabel.count()) return byLabel.first();
  }

  return null;
}

async function selectRadio(page, label) {
  const aliases = label === "Nao" ? ["Nao", "Não"] : [label];

  for (const alias of aliases) {
    const radio = page.getByRole("radio", { name: alias, exact: true });
    if (await radio.count()) {
      await radio.first().check();
      return;
    }

    const fallback = page.locator(`label:has-text("${alias}")`).first();
    if (await fallback.count()) {
      await fallback.click();
      return;
    }
  }

  throw new Error(`Nao encontrei o radio button "${label}".`);
}

async function fillDate(page, date) {
  let dateInput = page.locator("#DataCompetencia").first();

  if (!await dateInput.count()) {
    dateInput = page.locator('input[name="DataCompetencia"]').first();
  }

  if (!await dateInput.count()) {
    const labeledInput = await findVisibleInput(page, [/Data de Competencia/i, /Data de Competência/i]);
    if (!labeledInput) {
      throw new Error("Nao encontrei o campo Data de Competencia.");
    }
    dateInput = labeledInput;
  }

  await dateInput.fill(date);
  await dateInput.dispatchEvent("input");
  await dateInput.dispatchEvent("change");
  await dateInput.press("Tab");
  await page.waitForTimeout(700);
}

async function selectRegime(page, regime) {
  let regimeSelect = page.locator("#SimplesNacional_RegimeApuracaoTributosSN").first();

  if (!await regimeSelect.count()) {
    regimeSelect = page.locator('select[name*="RegimeApuracaoTributos" i]').first();
  }

  if (!await regimeSelect.count()) {
    regimeSelect = page.getByLabel(/Regime de Apuracao dos Tributos no Simples Nacional/i).first();
  }

  if (!await regimeSelect.count()) {
    throw new Error("Nao encontrei o select de regime de apuracao dos tributos.");
  }

  await regimeSelect.waitFor({ state: "attached", timeout: 30 * 1000 });

  const options = await regimeSelect.locator("option").evaluateAll((items) =>
    items.map((option) => ({
      value: option.value,
      text: option.textContent?.trim() ?? "",
    })),
  );

  const normalizedRegime = regime.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const normalizedOptions = options.map((option) => ({
    ...option,
    normalizedText: option.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),
  }));

  const matchingOption = normalizedOptions.find((option) =>
    option.normalizedText.includes("federais e municipal pelo simples nacional"),
  ) ?? normalizedOptions.find((option) =>
    option.normalizedText.includes(normalizedRegime),
  );

  if (matchingOption?.value) {
    await regimeSelect.evaluate((select, value) => {
      select.value = value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }, matchingOption.value);
  } else {
    await regimeSelect.evaluate((select) => {
      if (select.options.length > 1) {
        select.selectedIndex = 1;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  await regimeSelect.evaluate((select) => {
    if (typeof window.jQuery !== "undefined") {
      window.jQuery(select).trigger("chosen:updated");
      window.jQuery(select).trigger("change");
    }
  });

  await page.waitForTimeout(700);
}

async function fillCep(page, cep) {
  const candidates = [
    page.locator('input[name*="CEP" i]').filter({ visible: true }),
    page.locator('input[id*="CEP" i]').filter({ visible: true }),
    page.locator('input[name*="Cep" i]').filter({ visible: true }),
    page.locator('input[id*="Cep" i]').filter({ visible: true }),
  ];

  let cepInput = null;
  for (const candidate of candidates) {
    if (await candidate.count()) {
      cepInput = candidate.first();
      break;
    }
  }

  if (!cepInput) {
    const cepLabel = page.getByText(/^CEP$/i).first();
    if (await cepLabel.count()) {
      const labelId = await cepLabel.getAttribute("id").catch(() => null);
      if (labelId) {
        cepInput = page.locator(`label[for="${labelId}"] + input`).first();
      }

      if (!cepInput || !await cepInput.count()) {
        cepInput = cepLabel.locator("xpath=following::input[1]").first();
      }
    }
  }

  if (!cepInput || !await cepInput.count()) {
    throw new Error("Nao encontrei o campo CEP apos exibir os detalhes do emitente.");
  }

  await cepInput.fill(cep);
  await cepInput.press("Tab");
  await page.waitForTimeout(500);
}

export async function openPortalAndFillFirstPage(config, document) {
  const executablePath = findEdgeExecutable();
  const launchOptions = {
    headless: false,
    executablePath,
  };

  if (!executablePath) {
    delete launchOptions.executablePath;
  }

  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded" });

  console.log("\nSelecione o certificado e conclua o login manualmente no navegador.");
  console.log("O programa aguardara o dashboard por ate 10 minutos.");

  await Promise.race([
    page.waitForURL((url) => url.href.startsWith(DASHBOARD_URL), { timeout: 10 * 60 * 1000 }),
    page.waitForURL(/\/EmissorNacional\/Dashboard/, { timeout: 10 * 60 * 1000 }),
  ]);

  const novaNfse = page.getByText(/Nova NFS-e - Emissao Completa/i).first()
    .or(page.getByText(/Nova NFS-e — Emissão Completa/i).first());

  if (await novaNfse.count()) {
    await novaNfse.click();
  } else {
    await page.goto(PEOPLE_URL, { waitUntil: "domcontentloaded" });
  }

  await page.waitForURL(/\/EmissorNacional\/DPS\/Pessoas/, { timeout: 30 * 1000 });
  await page.waitForSelector("#DataCompetencia", { timeout: 30 * 1000 });
  console.log("Pagina Pessoas carregada.");

  const today = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());

  await fillDate(page, today);
  console.log("Data de competencia preenchida.");
  await selectRadio(page, "Nao");
  await selectRadio(page, config.papelNaEmissao);
  console.log("Configuracoes gerais preenchidas.");

  await selectRegime(page, config.regimeTributos);
  console.log("Regime tributario selecionado.");

  const detailsButton = page.getByRole("button", { name: /Exibir detalhes do emitente/i }).first();
  if (await detailsButton.count()) {
    await detailsButton.click();
  }

  await page.waitForTimeout(1200);

  await fillCep(page, config.cepEmitente);
  let cpfCnpjInput = page.locator("#Tomador\\.Inscricao\\.form-control-cnpj-alfanumerico").first();

  if (!await cpfCnpjInput.count()) {
    cpfCnpjInput = page.locator('input[name*="Tomador.Inscricao" i]').first();
  }

  if (!await cpfCnpjInput.count()) {
    cpfCnpjInput = await findVisibleInput(page, [/CPF\/CNPJ/i, /CPF ou CNPJ/i, /CPF/i, /CNPJ/i]);
  }

  if (!cpfCnpjInput || !await cpfCnpjInput.count()) {
    throw new Error("Nao encontrei o campo CPF/CNPJ do tomador.");
  }

  const firstCpfCnpjInput = cpfCnpjInput.first();
  await firstCpfCnpjInput.waitFor({ state: "visible", timeout: 30 * 1000 });

  await firstCpfCnpjInput.click();
  await firstCpfCnpjInput.press("Control+A");
  await firstCpfCnpjInput.press("Backspace");
  await page.waitForTimeout(300);
  await firstCpfCnpjInput.pressSequentially(document, { delay: 35 });
  await firstCpfCnpjInput.dispatchEvent("keydown");
  await firstCpfCnpjInput.dispatchEvent("keyup");
  await firstCpfCnpjInput.dispatchEvent("input");
  await firstCpfCnpjInput.dispatchEvent("change");
  await firstCpfCnpjInput.press("Tab");
  await firstCpfCnpjInput.blur();
  await page.waitForTimeout(1200);

  const searchButton = firstCpfCnpjInput
    .locator("xpath=following::button[contains(@class,'btn')][1]");

  if (await searchButton.count()) {
    await searchButton.click();
  } else {
    await firstCpfCnpjInput.press("Enter");
  }

  await page.waitForTimeout(1500);

  const nameInput = await findVisibleInput(page, [/Nome\/Razao Social/i, /Nome/i]);
  let name = "";
  if (nameInput) {
    name = await nameInput.inputValue().catch(() => "");
  }


  console.log("\nPrimeira pagina preenchida.");
  console.log(`Documento informado: ${document.slice(0, 3)}***${document.slice(-2)} (${document.length === 11 ? "CPF" : "CNPJ"})`);
  console.log(name ? `Nome carregado pelo portal: ${name}` : "Nome nao identificado automaticamente; confira o campo no navegador.");
  console.log("A automacao parou antes da proxima aba. Revise os dados diretamente no portal.");

  await new Promise(() => {});
}
