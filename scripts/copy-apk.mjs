import { copyFile, mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(projectRoot, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
const outputDir = join(projectRoot, "dist");
const target = join(outputDir, "treino.apk");

await stat(source);
await mkdir(outputDir, { recursive: true });
await copyFile(source, target);

console.log(`APK copiado para ${target}`);
