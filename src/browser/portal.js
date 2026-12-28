import { chromium } from "playwright";
import { confirmFirstCertificate } from "./certificate.js";
import { parseBrazilianCurrency } from "../validation/invoice.js";

const LOGIN_URL = "https://www.nfse.gov.br/EmissorNacional/Login?ReturnUrl=%2fEmissorNacional%2fDashboard";
const DASHBOARD_URL_PATTERN = /\/EmissorNacional\/Dashboard/i;
const CERTIFICATE_HOST = "certificado.nfse.gov.br";
const PEOPLE_URL = "https://www.nfse.gov.br/EmissorNacional/DPS/Pessoas";

// No portal, a aba "Valores" abre no endereco /DPS/Tributacao.
const VALUES_URL_PATTERN = /\/EmissorNacional\/DPS\/(Tributacao|Valores)/i;
const SERVICE_URL_PATTERN = /\/EmissorNacional\/DPS\/Servico/i;
// Tela final de revisao. O programa para aqui e nunca aciona o botao "Emitir NFS-e".
const REVIEW_URL_PATTERN = /\/EmissorNacional\/DPS\/EmitirNFSe/i;

async function launchChrome() {
  try {
    // channel "chrome" usa o Google Chrome instalado no computador.
    return await chromium.launch({ channel: "chrome", headless: false });
  } catch (error) {
    if (/is not found at|executable doesn't exist/i.test(error.message)) {
      throw new Error("Google Chrome nao encontrado. Instale o Chrome e rode npm start novamente.");
    }
    throw error;
  }
}

async function loginWithCertificate(page) {
  const helper = new AbortController();
  const dashboard = page.waitForURL(
    (url) => url.hostname === "www.nfse.gov.br" && DASHBOARD_URL_PATTERN.test(url.pathname),
    { timeout: 10 * 60 * 1000 },
  );
  // Evita rejeicao sem tratamento se o navegador fechar antes do await abaixo.
  dashboard.catch(() => {});

  console.log("\nEntrando com o certificado digital...");
  const confirmation = confirmFirstCertificate(CERTIFICATE_HOST, helper.signal);

  try {
    await page.locator("a.img-certificado").first().click({ timeout: 30 * 1000, noWaitAfter: true });
  } catch (error) {
    if (page.isClosed()) throw error;
    console.log("Nao consegui clicar em Acesso com Certificado Digital.");
  }

  confirmation.then((confirmed) => {
    if (confirmed) console.log("Primeiro certificado selecionado.");
    else if (!helper.signal.aborted) console.log("Selecione o certificado e conclua o login no navegador. O programa aguarda ate 10 minutos.");
  });

  try {
    await dashboard;
  } finally {
    helper.abort();
  }
  console.log("Login concluido.");
}

async function readPortalMessages(page) {
  const messages = await page
    .locator(".field-validation-error, .validation-summary-errors, .alert-danger, .jconfirm-box, .modal.in, .modal.show")
    .filter({ visible: true })
    .allInnerTexts()
    .catch(() => []);

  return [...new Set(messages.map((message) => message.replace(/\s+/g, " ").trim()).filter(Boolean))];
}

async function advanceToNextStep(page, stepName, nextUrlPattern) {
  // Clica uma unica vez, e somente no botao "Avancar" da aba atual.
  const advanceButton = page.locator("button").filter({ visible: true, hasText: /^\s*Avan[çc]ar\s*$/i }).first();

  try {
    // Espera o portal terminar as consultas em andamento antes de enviar a aba.
    await page.waitForFunction(() => {
      const loading = document.querySelector("#modalLoading");
      return !loading?.getClientRects().length && !(window.jQuery?.active > 0);
    }, null, { timeout: 30 * 1000 });
    await advanceButton.click({ timeout: 15 * 1000 });
    await page.waitForURL(nextUrlPattern, { timeout: 30 * 1000, waitUntil: "domcontentloaded" });
  } catch (error) {
    if (page.isClosed()) throw error;

    // Se o portal recusar, o operador corrige e avanca; o programa retoma na aba seguinte.
    console.log(`\nO portal nao avancou da aba ${stepName}.`);
    for (const message of await readPortalMessages(page)) console.log(`- ${message}`);
    console.log("Corrija no navegador e clique em Avancar. O programa continua sozinho depois disso.");
    await page.waitForURL(nextUrlPattern, { timeout: 10 * 60 * 1000, waitUntil: "domcontentloaded" });
  }

  await page.waitForLoadState("load");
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

async function selectNoForServiceIssqn(page) {
  // O campo ISSQN depende do codigo nacional e fica desabilitado ate o portal liberar as opcoes.
  const noRadio = page.locator(
    'input[type="radio"][name="ServicoPrestado.HaExportacaoImunidadeNaoIncidencia"][value="0"]',
  ).first();

  await noRadio.waitFor({ state: "attached", timeout: 30 * 1000 });

  await page.waitForFunction(() => {
    const radio = document.querySelector(
      'input[type="radio"][name="ServicoPrestado.HaExportacaoImunidadeNaoIncidencia"][value="0"]',
    );
    return radio && !radio.disabled;
  }, null, { timeout: 30 * 1000 });

  const noLabel = noRadio.locator("xpath=ancestor::label[1]");
  await noLabel.click({ force: true });

  await noRadio.evaluate((radio) => {
    radio.checked = true;
    radio.dispatchEvent(new Event("input", { bubbles: true }));
    radio.dispatchEvent(new Event("change", { bubbles: true }));
  });

  const isChecked = await noRadio.isChecked();
  if (!isChecked) {
    throw new Error("Nao foi possivel selecionar o radio Nao.");
  }

  await page.waitForTimeout(700);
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
  // Os detalhes do emitente aparecem em uma area recolhida apos o clique no botao correspondente.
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

async function fillByLabelAndTab(page, patterns, value) {
  for (const pattern of patterns) {
    const input = page.getByLabel(pattern, { exact: false }).filter({ visible: true }).first();
    if (await input.count()) {
      await input.fill(value);
      await input.dispatchEvent("input");
      await input.dispatchEvent("change");
      await input.press("Tab");
      await page.waitForTimeout(700);
      return input;
    }
  }

  for (const selector of [
    'input[name*="CodigoTributacao" i]',
    'input[id*="CodigoTributacao" i]',
    'input[name*="TributacaoNacional" i]',
    'input[id*="TributacaoNacional" i]',
    'input[name*="NBS" i]',
    'input[id*="NBS" i]',
  ]) {
    const input = page.locator(selector).filter({ visible: true }).first();
    if (await input.count()) {
      await input.fill(value);
      await input.dispatchEvent("input");
      await input.dispatchEvent("change");
      await input.press("Tab");
      await page.waitForTimeout(700);
      return input;
    }
  }

  throw new Error(`Nao encontrei o campo ${patterns[0]}.`);
}

async function fillSelect2ByIdAndTab(page, selectId, value) {
  // Alguns campos usam Select2 sobre um select oculto; os dois elementos precisam ser sincronizados.
  const hiddenSelect = page.locator(`#${selectId}`).first();
  if (!await hiddenSelect.count()) {
    throw new Error(`Nao encontrei o campo Select2 "${selectId}".`);
  }

  await hiddenSelect.waitFor({ state: "attached", timeout: 30 * 1000 });

  const options = await hiddenSelect.locator("option").evaluateAll((items) =>
    items.map((option) => ({
      value: option.value,
      text: option.textContent?.trim() ?? "",
    })),
  );

  const normalizedValue = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const matchingOption = options.find((option) =>
    option.value === value ||
    option.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(normalizedValue),
  );

  if (matchingOption?.value) {
    await hiddenSelect.evaluate((select, optionValue) => {
      select.value = optionValue;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      if (typeof window.jQuery !== "undefined") {
        window.jQuery(select).trigger("change.select2");
        window.jQuery(select).trigger("select2:select");
        window.jQuery(select).trigger("chosen:updated");
        window.jQuery(select).trigger("change");
      }
    }, matchingOption.value);
    await page.waitForTimeout(700);
    return;
  }

  let container = page.locator(`#select2-${selectId}-container`)
    .locator("xpath=ancestor::span[contains(@class,'selection')][1]").first();

  if (!await container.count()) {
    container = hiddenSelect.locator("xpath=following-sibling::*[contains(@class,'chosen-container')][1]").first();
  }

  if (!await container.count()) {
    container = page.locator(`#${selectId}_chosen`).first();
  }

  if (!await container.count()) {
    container = hiddenSelect.locator("xpath=following-sibling::span[contains(@class,'select2')][1]").first();
  }

  if (!await container.count()) {
    container = hiddenSelect.locator("xpath=following::*[contains(@class,'select2-selection')][1]").first();
  }

  if (!await container.count()) {
    container = hiddenSelect.locator("xpath=ancestor::div[contains(@class,'form-group')][1]")
      .locator(".select2-selection").first();
  }

  if (!await container.count()) {
    const nbsLabel = page.getByText(/Item da NBS correspondente/i).first();
    if (await nbsLabel.count()) {
      container = nbsLabel.locator("xpath=following::*[contains(@class,'select2-selection')][1]").first();
    }
  }

  if (!await container.count()) {
    throw new Error(`Nao encontrei o componente visual do campo "${selectId}".`);
  }

  await container.click();
  await page.waitForTimeout(300);

  let searchInput = page.locator(".select2-container--open input.select2-search__field").last();
  if (!await searchInput.count()) {
    searchInput = page.locator('input.select2-search__field:visible').last();
  }
  if (!await searchInput.count()) {
    throw new Error(`Nao encontrei a pesquisa visual do campo "${selectId}".`);
  }

  await searchInput.click();
  await searchInput.press("Control+A");
  await searchInput.press("Backspace");
  await searchInput.pressSequentially(value, { delay: 35 });
  await page.waitForTimeout(1000);
  await searchInput.press("Tab");
  await page.waitForTimeout(700);
}

async function selectMunicipality(page, municipality) {
  let municipalitySelect = page.locator("#LocalPrestacao_CodigoMunicipioPrestacao").first();

  if (!await municipalitySelect.count()) {
    municipalitySelect = page.locator('select[name*="Municipio" i]').first();
  }

  if (!await municipalitySelect.count()) {
    municipalitySelect = page.locator('select[id*="Municipio" i]').first();
  }

  if (!await municipalitySelect.count()) {
    municipalitySelect = page.getByLabel(/Municipio/i).locator("..").locator("select").first();
  }

  if (!await municipalitySelect.count()) {
    throw new Error("Nao encontrei o select de Municipio.");
  }

  await municipalitySelect.waitFor({ state: "attached", timeout: 30 * 1000 });

  const options = await municipalitySelect.locator("option").evaluateAll((items) =>
    items.map((option) => ({
      value: option.value,
      text: option.textContent?.trim() ?? "",
    })),
  );

  const normalizedMunicipality = municipality.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const matchingOption = options.find((option) =>
    option.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalizedMunicipality),
  );

  if (matchingOption?.value) {
    await municipalitySelect.evaluate((select, value) => {
      select.value = value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      if (typeof window.jQuery !== "undefined") {
        window.jQuery(select).trigger("select2:select");
        if (window.jQuery.fn.select2) {
          window.jQuery(select).trigger("change.select2");
        }
        window.jQuery(select).trigger("change");
      }
    }, matchingOption.value);
  } else {
    const select2Container = page.locator("#select2-LocalPrestacao_CodigoMunicipioPrestacao-container")
      .locator("xpath=ancestor::span[contains(@class,'select2-selection')][1]");

    if (!await select2Container.count()) {
      throw new Error("Nao encontrei o campo visual do municipio.");
    }

    await select2Container.click();
    await page.waitForTimeout(300);

    let searchInput = page.locator(".select2-container--open input.select2-search__field").last();
    if (!await searchInput.count()) {
      searchInput = page.locator('input.select2-search__field:visible').last();
    }
    if (!await searchInput.count()) {
      throw new Error("Nao encontrei o campo de pesquisa do municipio.");
    }

    await searchInput.click();
    await searchInput.press("Control+A");
    await searchInput.press("Backspace");
    await searchInput.pressSequentially("Itápolis", { delay: 35 });
    await page.waitForTimeout(1200);
    await searchInput.press("Tab");
    await page.waitForTimeout(700);
  }

  await page.waitForTimeout(700);
}

async function fillServicePage(page, config) {
  await page.waitForSelector("body", { timeout: 30 * 1000 });
  await selectMunicipality(page, config.municipio);

  await fillSelect2ByIdAndTab(
    page,
    "ServicoPrestado_CodigoTributacaoNacional",
    config.codigoTributacaoNacional,
  );

  await selectNoForServiceIssqn(page);

  await fillSelect2ByIdAndTab(
    page,
    "ServicoPrestado_CodigoNBS",
    config.codigoNBS,
  );

  let description = page.locator('textarea[name*="Descricao" i]').filter({ visible: true }).first();
  if (!await description.count()) {
    description = page.locator('textarea[id*="Descricao" i]').filter({ visible: true }).first();
  }
  if (!await description.count()) {
    description = page.getByLabel(/Descricao do Servico/i, { exact: false }).filter({ visible: true }).first();
  }
  if (!await description.count()) {
    description = page.getByLabel(/Descrição do Serviço/i, { exact: false }).filter({ visible: true }).first();
  }
  if (!await description.count()) {
    const descriptionLabel = page.getByText(/Descricao do Servico\/Fornecimento/i).first();
    if (await descriptionLabel.count()) {
      description = descriptionLabel.locator("xpath=following::textarea[1]").first();
    }
  }

  if (!await description.count()) {
    throw new Error("Nao encontrei o campo Descricao do Servico/Fornecimento.");
  }

  await description.fill(config.descricaoServico);
  await description.dispatchEvent("input");
  await description.dispatchEvent("change");
  await description.press("Tab");

  await page.waitForTimeout(700);
  console.log("Aba Servico preenchida.");
}

function formatBrazilianCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

async function selectNoForIssqnRetention(page) {
  // "Ha retencao do ISSQN pelo Tomador ou pelo Intermediario?": 0 = Nao, 1 = Sim.
  const noRadio = page.locator('input[type="radio"][name="ISSQN.HaRetencao"][value="0"]').first();
  await noRadio.waitFor({ state: "attached", timeout: 30 * 1000 }).catch(() => {
    throw new Error("Nao encontrei o radio button da retencao do ISSQN.");
  });

  if (!await noRadio.isChecked()) {
    // O portal pode liberar a opcao somente depois que o valor e informado.
    await page.waitForFunction(() => {
      const radio = document.querySelector('input[type="radio"][name="ISSQN.HaRetencao"][value="0"]');
      return radio && !radio.disabled;
    }, null, { timeout: 30 * 1000 }).catch(() => {
      throw new Error("O portal nao liberou a opcao de retencao do ISSQN.");
    });

    // O portal desenha o radio sobre o input; o clique no label aciona os eventos da pagina.
    await noRadio.locator("xpath=ancestor::label[1]").click();
    await page.waitForTimeout(500);
  }

  if (!await noRadio.isChecked()) {
    throw new Error("Nao foi possivel marcar Nao na retencao do ISSQN.");
  }
}

async function fillValuesPage(page, serviceValue) {
  const valueInput = page.locator('input[name="Valores.ValorServico"]').first();
  await valueInput.waitFor({ state: "visible", timeout: 30 * 1000 }).catch(() => {
    throw new Error("Nao encontrei o campo Valor da operacao/servico prestado.");
  });

  const formattedValue = formatBrazilianCurrency(serviceValue);
  await valueInput.click();
  await valueInput.press("Control+A");
  await valueInput.press("Backspace");
  await valueInput.pressSequentially(formattedValue.replace(/\./g, ""), { delay: 35 });
  await valueInput.press("Tab");
  await page.waitForTimeout(700);

  await selectNoForIssqnRetention(page);

  // Confere o que ficou no campo, pois a mascara do portal pode alterar o valor digitado.
  const shownValue = await valueInput.inputValue();
  if (parseBrazilianCurrency(shownValue) !== serviceValue) {
    throw new Error(`O campo de valor ficou com "${shownValue}", mas o esperado era "${formattedValue}". Corrija no navegador.`);
  }

  console.log(`Valor da operacao preenchido: R$ ${formattedValue}`);
  console.log("Retencao do ISSQN selecionada como Nao.");
}

export async function openPortalAndFillFirstPage(config, document, serviceValue) {
  const browser = await launchChrome();
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded" });

  // Usa um certificado ja instalado no Windows; nenhuma senha ou chave e lida ou armazenada.
  await loginWithCertificate(page);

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

  // O portal busca o nome pelo documento; espera a resposta antes de avancar.
  let name = "";
  for (let attempt = 0; attempt < 10 && !name; attempt += 1) {
    if (attempt) await page.waitForTimeout(1000);
    const nameInput = page.locator('input[name="Tomador.Nome"]').first();
    if (await nameInput.count()) name = (await nameInput.inputValue().catch(() => "")).trim();
  }

  console.log("\nPrimeira pagina preenchida.");
  console.log(`Documento informado: ${document.slice(0, 3)}***${document.slice(-2)} (${document.length === 11 ? "CPF" : "CNPJ"})`);
  console.log(name ? `Nome carregado pelo portal: ${name}` : "Nome nao identificado automaticamente; confira o campo no navegador.");

  await advanceToNextStep(page, "Pessoas", SERVICE_URL_PATTERN);
  console.log("Aba Servico carregada.");
  await fillServicePage(page, config);

  await advanceToNextStep(page, "Servico", VALUES_URL_PATTERN);
  console.log("Aba Valores carregada.");
  await fillValuesPage(page, serviceValue);

  await advanceToNextStep(page, "Valores", REVIEW_URL_PATTERN);
  console.log("\nTela Emitir NFS-e aberta. A nota NAO foi emitida.");
  console.log("Revise tomador, servico e valor. A emissao e feita somente por voce, no navegador.");

  // Mantem o navegador aberto para conferencia humana e nao aciona emissao.
  await new Promise(() => {});
}
