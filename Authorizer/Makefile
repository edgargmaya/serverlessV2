# SAM invoca `build-<LogicalId>`. Dos artefactos: Auth Server (clave privada) y Authorizer (solo pública).
.PHONY: build-AuthServerFunction build-AuthorizerFunction

build-AuthServerFunction:
	pnpm install --frozen-lockfile
	pnpm run prebuild
	pnpm run build:auth-server
	cp dist/auth-server.js $(ARTIFACTS_DIR)/handler.js
	cp dist/auth-server.js.map $(ARTIFACTS_DIR)/handler.js.map
	mkdir -p $(ARTIFACTS_DIR)/keys
	cp keys/private.jwk.json keys/public.jwk.json $(ARTIFACTS_DIR)/keys/

build-AuthorizerFunction:
	pnpm install --frozen-lockfile
	pnpm run prebuild
	pnpm run build:authorizer
	cp dist/authorizer.js $(ARTIFACTS_DIR)/handler.js
	cp dist/authorizer.js.map $(ARTIFACTS_DIR)/handler.js.map
	mkdir -p $(ARTIFACTS_DIR)/keys
	cp keys/public.jwk.json $(ARTIFACTS_DIR)/keys/
