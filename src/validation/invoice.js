export function normalizeDocument(value) {
  // O portal recebe somente os digitos de CPF/CNPJ.
  return String(value ?? "").replace(/\D/g, "");
}

export function validateDocument(value) {
  const digits = normalizeDocument(value);

  if (digits.length === 11) {
    return validateCpf(digits) ? digits : null;
  }

  if (digits.length === 14) {
    return validateCnpj(digits) ? digits : null;
  }

  return null;
}

function validateCpf(cpf) {
  // Rejeita CPF com todos os digitos iguais e valida os dois digitos verificadores.
  if (/^(\d)\1+$/.test(cpf)) return false;

  const calculateDigit = (body, factor) => {
    const sum = [...body].reduce((total, digit, index) => {
      return total + Number(digit) * (factor - index);
    }, 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  const firstDigit = calculateDigit(cpf.slice(0, 9), 10);
  const secondDigit = calculateDigit(cpf.slice(0, 10), 11);
  return firstDigit === Number(cpf[9]) && secondDigit === Number(cpf[10]);
}

function validateCnpj(cnpj) {
  if (/^(\d)\1+$/.test(cnpj)) return false;

  const calculateDigit = (body, weights) => {
    const sum = [...body].reduce((total, digit, index) => {
      return total + Number(digit) * weights[index];
    }, 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const firstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const secondWeights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const firstDigit = calculateDigit(cnpj.slice(0, 12), firstWeights);
  const secondDigit = calculateDigit(cnpj.slice(0, 13), secondWeights);

  return firstDigit === Number(cnpj[12]) && secondDigit === Number(cnpj[13]);
}

export function parseBrazilianCurrency(value) {
  const text = String(value ?? "").replace(/\s/g, "").replace(/^R\$/i, "");

  // Ponto seguido de tres digitos separa milhares: 1200 | 1.200 | 1.200,50 | 120,5
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(text)) {
    return Number(text.replace(/\./g, "").replace(",", "."));
  }

  // Ponto seguido de um ou dois digitos separa centavos: 120.50
  if (/^\d+\.\d{1,2}$/.test(text)) return Number(text);

  return null;
}
