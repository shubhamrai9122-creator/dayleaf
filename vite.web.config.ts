import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"

export default defineConfig({
  root: fileURLToPath(new URL("./web", import.meta.url)),
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  plugins: [
    react(),
    {
      name: "dayleaf-local-api",
      apply: "serve",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const path = req.url?.split("?")[0]
          if (path !== "/api/journal" && path !== "/api/coach") return next()
          try {
            const mod = await server.ssrLoadModule(
              fileURLToPath(new URL("." + path + ".ts", import.meta.url)),
            )
            if (req.aborted || res.destroyed) return
            const handler = mod[req.method || "GET"]
            if (!handler || !["GET", "PUT", "POST"].includes(req.method || "")) {
              res.writeHead(405)
              res.end()
              return
            }
            const chunks: Buffer[] = []
            for await (const piece of req) chunks.push(piece)
            const request = new Request("http://" + req.headers.host + path, {
              method: req.method,
              headers: req.headers as HeadersInit,
              body: chunks.length ? Buffer.concat(chunks) : undefined,
            })
            const response: Response = await handler(request)
            res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
            res.end(Buffer.from(await response.arrayBuffer()))
          } catch (e) {
            // React Strict Mode cancels the first journal fetch in development.
            if (!req.aborted && !res.destroyed) next(e)
          }
        })
      },
    },
  ],
  server: { host: "127.0.0.1", fs: { allow: [fileURLToPath(new URL(".", import.meta.url))] } },
  define: { "import.meta.env.VITE_DAYLEAF_ACCOUNTS": JSON.stringify("1") },
  build: {
    outDir: fileURLToPath(new URL("./dist-web", import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
})
