import { copyFile, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outputDir = join(projectRoot, "www");

const files = ["index.html", "styles.css", "app.js"];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

await Promise.all(
  files.map((file) => copyFile(join(projectRoot, file), join(outputDir, file))),
);

console.log(`Arquivos web copiados para ${outputDir}`);
