import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { validateDocument } from "../validation/invoice.js";

export async function collectDocument() {
  const rl = readline.createInterface({ input, output });

  try {
    while (true) {
      const response = await rl.question("CPF ou CNPJ do tomador (somente numeros): ");
      const document = validateDocument(response);

      if (document) return document;
      output.write("Documento invalido. Informe um CPF com 11 digitos ou CNPJ com 14 digitos.\n");
    }
  } finally {
    rl.close();
  }
}
