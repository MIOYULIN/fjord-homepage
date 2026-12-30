#!/bin/sh
# Run from the repository root. Keep package and browser data local.
export HOME="$PWD/.local/home" TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.local/cache"
export XDG_CONFIG_HOME="$HOME/.config" PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/browsers"
export npm_config_userconfig="$HOME/.npmrc" npm_config_globalconfig="$HOME/npmrc" npm_config_cache="$XDG_CACHE_HOME/npm"
mkdir -p "$HOME" "$TMPDIR" "$XDG_CACHE_HOME"
exec "$@"
