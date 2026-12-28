import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { parseBrazilianCurrency, validateDocument } from "../validation/invoice.js";

export async function collectDocument() {
  const rl = readline.createInterface({ input, output });

  try {
    while (true) {
      // Pontuação digitada pelo operador é removida pela validação.
      const response = await rl.question("CPF ou CNPJ do tomador (somente numeros): ");
      const document = validateDocument(response);

      if (document) return document;
      output.write("Documento invalido. Informe um CPF com 11 digitos ou CNPJ com 14 digitos.\n");
    }
  } finally {
    rl.close();
  }
}

export async function collectServiceValue() {
  const rl = readline.createInterface({ input, output });

  try {
    while (true) {
      const response = await rl.question("Valor da vistoria em reais (exemplo: 120,00): ");
      const value = parseBrazilianCurrency(response);

      if (value !== null && value > 0) return value;
      output.write("Valor invalido. Informe um valor maior que zero, como 120,00.\n");
    }
  } finally {
    rl.close();
  }
}
