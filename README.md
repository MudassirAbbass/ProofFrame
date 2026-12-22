# ProofFrame

Repository verification · by Mudassir Abbas

Audit a public GitHub repository, a local folder or pasted evidence. Try the example and filter failed checks. Replace the example with a small Node project. Export a JSON record or save a static SVG for a README. Each timestamp is elapsed time from scan start. The badge counts checks, it does not certify a project.

## Offline archives

Choose **Offline GitHub ZIP review**, select a source ZIP and click **Inspect ZIP only**. Single root folders are detected. The review reads only the file index and root evidence in memory. It skips execution, GitHub calls and model requests. Limits are 5 MiB per ZIP, 15,000 entries and 500 kB per evidence file. Stored and deflated ZIP entries are supported. This reader does not certify archive integrity.

## Evidence boundaries

GitHub mode reads the HEAD tree and selected blobs anonymously. Rate limits and network policy apply. Folder mode indexes filenames, README, manifest and npm lock. Checks compare explicit scripts, paths and direct dependency specs. Build-generated files, encoded links and indirect dependencies need review. Runtime claims remain unverified unless tested separately. No packages are installed. Optional local Ollama extraction accepts only verbatim excerpts.

## Offline test lane

Use a disposable Docker environment and trusted code only. Containers are not a complete sandbox. Prepare the node:24-alpine image first. In PowerShell set $env:ALLOW_DOCKER='yes' and run node server.mjs. Pick a small folder with self-contained Node tests, enable Docker and confirm. Only visible JS/MJS/CJS/JSON files with simple paths are staged. Run time includes container startup. No package downloads, network or writeable source. The test lane uses original files even when the static fields are edited. A failed or missing runner remains unverified. Logs may contain sensitive output. See [Docker run](https://docs.docker.com/engine/containers/run/) and [Git trees](https://docs.github.com/en/rest/git/trees).

## Launch

Use Node.js 24 or newer. No package downloads are required. Extract the folder first. On Windows double-click **Start.cmd**, or run `node server.mjs` from this folder and open [the workspace](http://127.0.0.1:4311). Stop with Ctrl+C. Change the PORT environment variable when launching manually to pick another port.

## Verification and internals

Run `node --test test.mjs`. The suite checks the engine, a real HTTP round trip, local origin controls and storage behavior. The front end is in index.html, style.css and ui.js. The server calls run(input) in engine.mjs. See the sample object in test.mjs for a request. POST /api/run accepts JSON up to 8 MiB, with the X-Session value from the local page. Responses provide a title and project-specific fields.

Responses are retained locally in .data/history.sqlite in plain text. History can open or delete any of the latest 60 saved results. GET /api/history lists results, GET or DELETE /api/history/{id} opens or removes one. Send save=false as a JSON boolean to skip persistence. Keep the data folder private. This single-user tool listens on loopback. Do not expose it through a public tunnel or share the session token.
