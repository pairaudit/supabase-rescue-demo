#!/usr/bin/env node
// PreToolUse(Bash) guard shared by Claude Code, Codex and Antigravity (agy).
// This demo is intentionally vulnerable: it may only touch the local Supabase stack on 127.0.0.1.
// Blocks: supabase link / db push / --linked / --db-url / project-level commands, and any URL that is not localhost.
//   Claude Code  .claude/settings.json  node ".../guard-local-only.mjs"
//   Codex        .codex/hooks.json      node ".../guard-local-only.mjs" --agent=codex
//   Antigravity  .agents/hooks.json     node ".../guard-local-only.mjs" --agent=agy
const AGENT = (process.argv.find((a) => a.startsWith('--agent=')) ?? '--agent=claude').slice(8);
const LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;

export function violation(cmd) {
  const c = cmd.replace(/\s+/g, ' ');
  const rules = [
    [/\bsupabase\s+(link|unlink|login|projects|branches|secrets|domains|vanity-subdomains|sso|ssl-enforcement|network-bans|network-restrictions)\b/, 'remote Supabase command'],
    [/\bsupabase\s+db\s+(push|pull|remote|dump|lint)\b[^|;&]*(--linked|--db-url)|\bsupabase\s+db\s+(push|pull)\b/, 'supabase db push/pull'],
    [/\bsupabase\s+(functions\s+deploy|functions\s+delete|migration\s+(repair|list))\b/, 'remote Supabase command'],
    [/--linked\b|--db-url\b|--project-ref\b/, '--linked / --db-url / --project-ref'],
    [/\bgit\s+push\b/, 'publishing is done by the user, not the agent'],
    [/(^|[\s;&|(])gh(\s|$)/, 'the gh CLI is not used in this repo'],
  ];
  for (const [re, why] of rules) if (re.test(c)) return why;
  for (const m of c.matchAll(/\bhttps?:\/\/([^\s/'"`)]+)/gi)) {
    const host = m[1].replace(/^[^@]*@/, '');
    if (!LOCAL.test(host)) return `non-local host: ${host}`;
  }
  return null;
}

const ADAPTERS = {
  claude: { read: (i) => i.tool_input?.command, deny: (w) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: w } }), pass: () => ({}) },
  codex: { read: (i) => i.tool_input?.command, deny: (w) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: w } }), pass: () => ({}) },
  // UNVERIFIED: agy reply shape for a deny; "decision" is required, "allow" is documented, "deny" is assumed.
  agy: { read: (i) => (i.toolCall?.name === 'run_command' ? i.toolCall.args?.CommandLine : undefined), deny: (w) => ({ decision: 'deny', reason: w }), pass: () => ({ decision: 'allow' }) },
};
const a = ADAPTERS[AGENT] ?? ADAPTERS.claude;

if (import.meta.url === `file://${process.argv[1]}`) {
  let raw = '';
  process.stdin.on('data', (d) => (raw += d)).on('end', () => {
    let reply = a.pass();
    try {
      const cmd = a.read(JSON.parse(raw));
      const why = typeof cmd === 'string' ? violation(cmd) : null;
      if (why) reply = a.deny(`Blocked by guard-local-only: ${why}. This demo runs only against local Supabase on 127.0.0.1; tell the user instead.`);
    } catch {
      // malformed input: do not block
    }
    process.stdout.write(JSON.stringify(reply));
  });
}
