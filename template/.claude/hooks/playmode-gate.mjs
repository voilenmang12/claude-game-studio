// PreToolUse hook: Play Mode only with the user's go-ahead, when the studio turns the gate on.
//
// Off unless the game has `.claude/playmode-gate` (a studio copies it in from its overlay). When on, a Bash or
// PowerShell command that runs `Tools/playmode.mjs` is refused unless the main checkout holds an approval:
// `production/session-state/playmode-ok`, written after the user said yes in chat, younger than APPROVAL_HOURS.
// `playmode.mjs --help` always passes. Compile (`unity recompile`) and `ui-check.mjs` are not Play Mode and pass.
//
// The hook cannot tell whether the user really said yes: it makes running Play Mode a deliberate, visible step
// instead of a habit. The rule in the studio rules is what binds.
//
// Exit 2 refuses (stderr goes to Claude). Exit 0 for everything else, and whenever the hook cannot decide.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const APPROVAL_HOURS = 6;
const APPROVAL = path.join('production', 'session-state', 'playmode-ok');

/** True when the command runs playmode.mjs for something other than its help. */
export function runsPlayMode(command) {
  const c = String(command ?? '');
  if (!/playmode\.mjs/.test(c)) return false;
  const parts = c.split(/&&|\|\||;|\n/).filter((p) => /playmode\.mjs/.test(p));
  return parts.some((p) => !/playmode\.mjs\s+(--help|-h)\b/.test(p));
}

/** The main checkout of the repo that holds `dir` (a worktree's main checkout, or `dir` itself). */
export function mainCheckout(dir) {
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return path.basename(common) === '.git' ? path.dirname(common) : dir;
  } catch {
    return dir;
  }
}

/** null when the command may run, else the reason to refuse. */
export function decide(command, project, now = Date.now()) {
  if (!runsPlayMode(command)) return null;
  const main = mainCheckout(project);
  const gated = [project, main].some((d) => fs.existsSync(path.join(d, '.claude', 'playmode-gate')));
  if (!gated) return null;
  const file = path.join(main, APPROVAL);
  let st = null;
  try { st = fs.statSync(file); } catch { /* no approval */ }
  if (st && now - st.mtimeMs < APPROVAL_HOURS * 3600 * 1000) return null;
  const why = st ? `the approval in ${APPROVAL} is older than ${APPROVAL_HOURS} h` : `there is no ${APPROVAL}`;
  return [
    `Play Mode is gated in this studio (.claude/studio-rules.md): ${why}.`,
    'Do not run it now. Check what you can without it (compile, EditMode tests, ui-check.mjs, scripts) and list',
    'what only Play Mode can confirm under "Needs Play Mode" in the report. To run it, ask the user in one line',
    'what it would check. Only after the user says yes in chat, write their words to the approval file in the main',
    `checkout: echo "<date> <user's words>" > "${file.replace(/\\/g, '/')}"`,
    'and batch every pending check into one run. Never write that file without the user\'s yes.',
  ].join('\n');
}

function main() {
  let input = '';
  try { input = fs.readFileSync(0, 'utf8'); } catch { process.exit(0); }
  let data;
  try { data = JSON.parse(input); } catch { process.exit(0); }
  if (!/^(Bash|PowerShell)$/.test(data.tool_name ?? '')) process.exit(0);
  const project = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
  const reason = decide(data.tool_input?.command, project);
  if (!reason) process.exit(0);
  process.stderr.write(reason + '\n');
  process.exit(2);
}

if (/playmode-gate\.mjs$/.test(process.argv[1] ?? '')) {
  main();
}
