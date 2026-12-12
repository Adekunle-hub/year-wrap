/**
 * Dev tool: renders individual frames of the movie to PNG, so a design
 * change can be checked without a full render.
 *
 *   npx tsx scripts/preview-stills.ts <props.json> <outDir> <frame> [frame...]
 *
 * props.json holds YearWrappedMovie's input props ({ storyboard, media, statistics }).
 */
import path from "node:path";
import fs from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

async function main() {
  const [propsPath, outDir, ...frameArgs] = process.argv.slice(2);
  if (!propsPath || !outDir || frameArgs.length === 0) {
    console.error("usage: tsx scripts/preview-stills.ts <props.json> <outDir> <frame> [frame...]");
    process.exit(1);
  }
  const inputProps = JSON.parse(await fs.readFile(propsPath, "utf8"));
  await fs.mkdir(outDir, { recursive: true });
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "remotion", "index.ts") });
  // Fixed port: the default probe can land on a port the Next.js dev server already holds over IPv6.
  const port = 3290;
  const composition = await selectComposition({ serveUrl, id: "YearWrappedMovie", inputProps, port });
  for (const arg of frameArgs) {
    const frame = Math.min(Number(arg), composition.durationInFrames - 1);
    const output = path.join(outDir, `frame-${String(frame).padStart(4, "0")}.png`);
    await renderStill({ composition, serveUrl, inputProps, frame, output, port });
    console.log(output);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
