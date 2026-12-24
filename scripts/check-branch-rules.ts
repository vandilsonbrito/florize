// Confirms that GitHub protects develop and main as .github/rulesets/protected-branches.json says,
// and that nobody can bypass the rule given:
//   node scripts/check-branch-rules.ts required_status_checks
//   node scripts/check-branch-rules.ts pull_request
// It only reads from GitHub, with the login of the `gh` command.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

interface Rule {
  type: string;
  ruleset_id?: number;
  parameters?: { required_status_checks?: { context: string; integration_id?: number }[] };
}

interface Ruleset {
  // GitHub leaves it out for whoever cannot edit the rules.
  bypass_actors?: unknown[];
  rules: Rule[];
}

const FILE = new URL('../.github/rulesets/protected-branches.json', import.meta.url);

const gh = (path: string): unknown =>
  JSON.parse(execFileSync('gh', ['api', `repos/{owner}/{repo}/${path}`], { encoding: 'utf8' }));

/** The names of the checks, each with the application that has to send the result. */
const checksOf = (rules: Rule[]) =>
  rules
    .flatMap(({ parameters }) => parameters?.required_status_checks ?? [])
    .map(({ context, integration_id }) => `${context} (${integration_id ?? 'any application'})`)
    .sort();

const [type] = process.argv.slice(2);
const wanted = (JSON.parse(readFileSync(FILE, 'utf8')) as Ruleset).rules.filter(
  (rule) => rule.type === type,
);
if (wanted.length === 0) throw new Error(`The file has no rule of the type ${type}`);

const problems: string[] = [];
for (const branch of ['develop', 'main']) {
  const active = (gh(`rules/branches/${branch}`) as Rule[]).filter((rule) => rule.type === type);
  // A rule that somebody can bypass protects nothing, so it does not count.
  const enforced = active.filter(({ ruleset_id }) => {
    const { bypass_actors } = gh(`rulesets/${ruleset_id}`) as Ruleset;
    return bypass_actors?.length === 0;
  });
  if (enforced.length === 0) problems.push(`${branch}: no ${type} without a bypass`);

  const expected = checksOf(wanted);
  const found = checksOf(enforced);
  console.log(`${branch}: ${enforced.length} ${type} without a bypass. ${found.join(', ')}`.trim());
  if (!isDeepStrictEqual(found, expected)) {
    problems.push(`${branch}: the file requires ${expected.join(', ')}`);
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
