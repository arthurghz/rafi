#!/usr/bin/env bash
# rafi config-protection PreToolUse hook (borrowed from ECC, simplified).
# Blocks edits to linter/formatter/build config so the agent fixes CODE, not the rules.
# Wire in .claude/settings.json under hooks.PreToolUse for Edit|Write tools.
# Reads the tool-call JSON on stdin; exits non-zero (with a message on stderr) to block.

set -euo pipefail
payload="$(cat)"

# Extract the target file path from the Edit/Write tool input (jq if available).
if command -v jq >/dev/null 2>&1; then
  file="$(printf '%s' "$payload" | jq -r '.tool_input.file_path // .tool_input.path // empty')"
else
  file="$(printf '%s' "$payload" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]+"' | head -1 | sed -E 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')"
fi

[ -z "${file:-}" ] && exit 0

case "$(basename "$file")" in
  .eslintrc|.eslintrc.*|eslint.config.*|.prettierrc|.prettierrc.*|prettier.config.*|\
  tsconfig.json|tsconfig.*.json|.editorconfig|biome.json|.npmrc|commitlint.config.*|\
  .husky|lint-staged.config.*)
    echo "config-protection: refusing to edit '$file'. Fix the code to satisfy the rule instead of weakening the linter/formatter/build config. If the rule itself is wrong, raise it with a human." >&2
    exit 2
    ;;
esac

# Protect the generated contract artifacts too — they must be regenerated, not hand-edited.
case "$file" in
  */packages/contracts/openapi/openapi.json|*/packages/contracts/asyncapi/asyncapi.yaml)
    echo "config-protection: '$file' is GENERATED. Edit the Zod source in packages/contracts/src and run the gen scripts (see rafi-contract-first)." >&2
    exit 2
    ;;
esac

exit 0
