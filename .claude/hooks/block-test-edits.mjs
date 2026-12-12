#!/usr/bin/env node
// PreToolUse hook for the `implementer` subagent (wired in .claude/agents/implementer.md).
// The implementer makes tests green by changing code, never by changing the tests, so any
// attempt to edit a test file or a test helper is blocked with exit code 2. Claude Code shows
// the stderr message to the agent, which then has to fix the code instead.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// `foo.test.ts`, `foo.int.test.ts`, `Foo.test.tsx`, `foo.spec.mjs`, and shared helpers in `src/test/`.
const TEST_PATH = /(\.(test|spec)\.[cm]?[jt]sx?$)|(\/src\/test\/)/;
const TEST_PATH_IN_COMMAND = /(\S*\.(test|spec)\.[cm]?[jt]sx?)|(\S*src\/test\/\S*)/;
// Shell commands that can change a file. Reading a test (cat, grep, vitest run) stays allowed.
// A bare `>` is a redirect; `=>` (arrow functions) and `->` are not.
const WRITING_COMMAND =
  /((?<![=-])>|\btee\b|\bsed\s+-i|\bperl\s+-[a-z]*i|\bmv\b|\bcp\b|\brm\b|\btouch\b|\bgit\s+(checkout|restore|rm|mv)\b)/;
const FILE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];

/** Returns a reason to block the tool call, or null to allow it. */
export const findBlockReason = (input) => {
  const toolName = input.tool_name;
  const toolInput = input.tool_input ?? {};

  if (FILE_TOOLS.includes(toolName)) {
    const filePath = toolInput.file_path ?? toolInput.notebook_path ?? '';
    if (TEST_PATH.test(filePath)) {
      return `implementer may not edit tests (${filePath}). Change the code so the test passes; if the test itself is wrong, stop and say so.`;
    }
    return null;
  }

  if (toolName === 'Bash') {
    // `2>&1` and `> /dev/null` only redirect output; they are common when running tests.
    const command = (toolInput.command ?? '').replace(/\d?>&\d|\d?>>?\s*\/dev\/null/g, '');
    // Judge each part of a compound command on its own, so "write src/a.ts && run a.test.ts" passes
    // while "cd x && sed -i ... a.test.ts" is still blocked. Heredoc bodies are split by line too.
    const segments = command.split(/&&|\|\||;|\||\n/);
    const writesTest = segments.some((segment) => TEST_PATH_IN_COMMAND.test(segment) && WRITING_COMMAND.test(segment));
    if (writesTest) {
      return 'implementer may not change test files from the shell. Change the code so the test passes; if the test itself is wrong, stop and say so.';
    }
  }

  return null;
};

const main = () => {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const reason = findBlockReason(input);
  if (reason) {
    process.stderr.write(`${reason}\n`);
    process.exit(2);
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
