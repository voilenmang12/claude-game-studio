#!/usr/bin/env bash
# PreToolUse hook: runs playmode-gate.mjs (Play Mode only with the user's go-ahead, when .claude/playmode-gate
# exists). Without Node it lets the call through.
command -v node >/dev/null 2>&1 || exit 0
exec node "$(dirname "$0")/playmode-gate.mjs"
