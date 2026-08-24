# SAM invoca `build-<LogicalId>` en una copia de CodeUri.
# La capa Fastify llega de npmjs (@edgargmaya/fastify-layer); esbuild la mete en handler.js.
.PHONY: build-GreetingFunction

build-GreetingFunction:
	pnpm install --frozen-lockfile
	pnpm run build
	cp dist/handler.js $(ARTIFACTS_DIR)/handler.js
	cp dist/handler.js.map $(ARTIFACTS_DIR)/handler.js.map
