# GWAS Explorer client

Use the frontend Docker builder's Node 24 and npm 10 versions for release parity.
Run these commands from `client/`:

| Command | Result |
| --- | --- |
| `npm ci` | Install the locked dependencies. |
| `npm start` | Start Vite on port 3000; `/api` and `/web` proxy to the backend on port 9000. |
| `npm test` | Run the Vitest suite once; also write `junit.xml`. |
| `npm run build` | Create the deployable static site in `build/` without editing source files. |
| `npm run preview` | Serve the production bundle locally. |

Keep the trailing slash on the deployed application path. Assets and API
requests are relative to that path; navigation uses hash routes. The Apache
runtime and deployment still use the existing `REACT_APP_VERSION` and
`REACT_APP_DEPLOYMENT_DATE` build arguments. To set footer metadata for a
local build, set `VITE_APP_VERSION` and `VITE_APP_DEPLOYMENT_DATE` instead.

See [local verification](../local/README.md) for backend setup, the browser
smoke test, and the accessibility audit.
