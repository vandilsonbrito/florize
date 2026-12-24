// Confirms that a job passed in the CI, for the current commit of develop:
//   node scripts/check-ci-run.ts stack
// It only reads from GitHub, with the login of the `gh` command.
import { execFileSync } from 'node:child_process';

const gh = (...args: string[]) => execFileSync('gh', args, { encoding: 'utf8' });

const [job] = process.argv.slice(2);
if (!job) throw new Error('Give the name of the job');

const current = gh('api', 'repos/{owner}/{repo}/commits/develop', '--jq', '.sha').trim();

// Whatever its result was. Asking only for the runs that passed would find an old one.
const latest = ['--workflow', 'ci.yml', '--branch', 'develop', '--status', 'completed'];
const [run] = JSON.parse(
  gh('run', 'list', ...latest, '--limit', '1', '--json', 'databaseId,headSha'),
) as { databaseId: number; headSha: string }[];
if (!run) throw new Error('No run of the CI has ended on develop');

const { jobs } = JSON.parse(gh('run', 'view', String(run.databaseId), '--json', 'jobs')) as {
  jobs: { name: string; conclusion: string }[];
};
const conclusion = jobs.find(({ name }) => name === job)?.conclusion ?? 'missing';

console.log(`develop: ${current}\nrun ${run.databaseId}: ${run.headSha}\n${job}: ${conclusion}`);
if (run.headSha !== current || conclusion !== 'success') {
  console.error(`The job ${job} did not pass for the current commit of develop`);
  process.exitCode = 1;
}
