import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const clientDir = "dist/client";
const assetsDir = join(clientDir, "assets");
const assets = await readdir(assetsDir);
const entryScript = assets.find((name) => /^index-.*\.js$/.test(name));
const stylesheet = assets.find((name) => /^styles-.*\.css$/.test(name));

if (!entryScript || !stylesheet) {
  throw new Error("Could not find built client index JS and stylesheet assets.");
}

await writeFile(
  join(clientDir, "index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>My 5-Minute Club</title>
    <meta name="description" content="5 Minutes. 6 Questions. Every Day at 7 PM." />
    <meta name="theme-color" content="#1E3A8A" />
    <link rel="stylesheet" href="/assets/${stylesheet}" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" href="/icon-192.png" type="image/png" />
    <link rel="apple-touch-icon" href="/icon-192.png" />
  </head>
  <body>
    <script type="module" src="/assets/${entryScript}"></script>
  </body>
</html>
`,
);
