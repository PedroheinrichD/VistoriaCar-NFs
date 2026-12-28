// Canal unico de andamento: o fluxo publica, o painel e o terminal exibem.
const listeners = new Set();

export const STEPS = ["Login", "Pessoas", "Serviço", "Valores", "Conferência"];

export function onStatus(listener) {
  listeners.add(listener);
}

// tone: "info" (andamento), "attention" (depende do operador), "done" ou "error".
export function report(message, { step, tone = "info" } = {}) {
  console.log(message);
  for (const listener of listeners) listener({ message, step, tone });
}
