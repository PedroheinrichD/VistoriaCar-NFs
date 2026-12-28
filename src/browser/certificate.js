import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT_PATH = fileURLToPath(new URL("./select-certificate.ps1", import.meta.url));

// A janela de certificados pertence ao Chrome, nao a pagina, e o Playwright nao a alcanca.
// Resolve true quando o primeiro certificado foi confirmado.
export function confirmFirstCertificate(hostName, signal) {
  if (process.platform !== "win32") return Promise.resolve(false);

  return new Promise((resolve) => {
    const helper = spawn("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-File", SCRIPT_PATH,
      "-ParentProcessId", String(process.pid),
      "-HostName", hostName,
    ], { signal, stdio: "ignore", windowsHide: true });

    helper.on("error", () => resolve(false));
    helper.on("exit", (code) => resolve(code === 0));
  });
}
