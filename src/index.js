import { readFile } from "node:fs/promises";
import { collectDocument, collectServiceValue } from "./prompts/collect-data.js";
import { openPortalAndFillFirstPage } from "./browser/portal.js";

const config = JSON.parse(await readFile(new URL("./config/service.json", import.meta.url), "utf8"));

try {
  const document = await collectDocument();
  const serviceValue = await collectServiceValue();
  await openPortalAndFillFirstPage(config, document, serviceValue);
} catch (error) {
  console.error(`\nNotaFlow interrompeu o fluxo: ${error.message}`);
  process.exitCode = 1;
}
