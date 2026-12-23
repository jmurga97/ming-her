// Creates the two Ming Brain users of the ACM lines, saves their tokens in .dev.vars and checks what they can do.
// It asks for the token of a Ming Brain administrator, which is neither shown nor saved.
// Usage: bun run connect:brain https://...
import { appendFile, readFile } from "node:fs/promises";

import { $ } from "bun";

const SECRETS = ".dev.vars";
// The emails only name the lines. Nobody can sign in with them.
const lines = [
  { key: "BRAIN_CLINIC_TOKEN", email: "linea-clinicas@acm.example", name: "Línea de clínicas", role: "clientes" },
  { key: "BRAIN_STAFF_TOKEN", email: "linea-interna@acm.example", name: "Línea interna", role: "administracion" },
];

const { origin: url } = new URL(process.argv[2] ?? "");
if (/^BRAIN_/m.test(await readFile(SECRETS, "utf8")))
  throw new Error(`${SECRETS} ya tiene valores BRAIN_*. Quítalos antes.`);

async function readHidden(question: string): Promise<string> {
  if (!process.stdin.isTTY) return (await Bun.stdin.text()).trim();
  await $`stty -echo < /dev/tty`;
  try {
    return prompt(question)?.trim() ?? "";
  } finally {
    await $`stty echo < /dev/tty`;
    console.log();
  }
}

const admin = await readHidden("Token de administrador de Ming Brain:");

const post = (path: string, { token, body }: { token: string; body: object }) =>
  fetch(url + path, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });

async function change<T>(procedure: string, body: object): Promise<T> {
  const response = await post(`/trpc/admin.${procedure}`, { token: admin, body });
  if (!response.ok) throw new Error(`${procedure}: Ming Brain respondió ${response.status}`);
  return ((await response.json()) as { result: { data: T } }).result.data;
}

const issued: { key: string; token: string }[] = [];
for (const { key, email, name, role } of lines) {
  await change("saveUser", { email, name, role });
  // A run that stopped halfway may have left one that nobody kept.
  await change("revokeUserTokens", { email });
  const { token } = await change<{ token: string }>("createUserToken", { email });
  issued.push({ key, token });
}
const saved = [`BRAIN_URL=${url}`, ...issued.map(({ key, token }) => `${key}=${token}`)];
await appendFile(SECRETS, `\n${saved.join("\n")}\n`);
console.log(`Usuarios creados. Tokens guardados en apps/api/${SECRETS}.`);

for (const { key, token } of issued) {
  const isClinic = key === "BRAIN_CLINIC_TOKEN";
  const listUsers = await fetch(`${url}/trpc/admin.listUsers`, { headers: { authorization: `Bearer ${token}` } });
  const mcp = await post("/mcp", { token, body: { jsonrpc: "2.0", id: 1, method: "tools/list" } });
  if (listUsers.status !== 403) throw new Error(`${key} puede administrar Ming Brain. Revoca su token.`);
  if (mcp.status !== (isClinic ? 403 : 200)) throw new Error(`${key}: /mcp respondió ${mcp.status}`);
  for (const query of ["autoclave", "factura de prueba"]) {
    const found = await post("/trpc/search", { token, body: { query } });
    if (!found.ok) throw new Error(`${key}: la búsqueda respondió ${found.status}`);
    const { data } = ((await found.json()) as { result: { data: { title: string }[] } }).result;
    console.log(`${key} · «${query}»: ${data.map(({ title }) => title).join(" | ") || "nada"}`);
  }
}
