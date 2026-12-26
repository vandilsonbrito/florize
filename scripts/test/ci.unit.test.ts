import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { SERVICES } from './stack.ts';

interface Step {
  name?: string;
  uses?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
  if?: string;
  run?: string;
}

interface Job {
  if?: string;
  'timeout-minutes'?: number;
  steps: Step[];
}

interface Workflow {
  on: Record<string, { branches: string[]; types?: string[] }>;
  permissions: Record<string, string>;
  concurrency: Record<string, string>;
  jobs: Record<string, Job>;
}

interface Compose {
  services: { postgres: { image: string; volumes: (string | { source: string })[] } };
}

interface Ruleset {
  rules: {
    type: string;
    parameters?: { required_status_checks?: { context: string; integration_id: number }[] };
  }[];
}

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const readText = (path: string) => readFile(`${ROOT}${path}`, 'utf8');

const text = await readText('.github/workflows/ci.yml');
const workflow = parse(text) as Workflow;
const compose = parse(await readText('compose.yaml')) as Compose;

const jobs = Object.entries(workflow.jobs);
const steps = jobs.flatMap(([job, { steps }]) => steps.map((step) => ({ job, ...step })));

/** What a job runs, in order. The steps that only show logs after a failure are left out. */
const commandsOf = (job: string) =>
  steps.flatMap((step) => (step.job === job && !step.if && step.run ? [step.run.trim()] : []));

describe('continuous integration', () => {
  it('FUND-12 starts when a pull request to develop or main is opened or updated', () => {
    expect(workflow.on).toEqual({
      pull_request: {
        branches: ['develop', 'main'],
        types: ['opened', 'synchronize', 'reopened', 'edited'],
      },
      push: { branches: ['develop', 'main'] },
    });
  });

  it('FUND-12 checks types, lint, unit tests, integration tests and the build', () => {
    expect(commandsOf('check')).toEqual([
      'pnpm install --frozen-lockfile',
      'pnpm typecheck',
      'pnpm lint',
      'pnpm test:unit --reporter=verbose',
      'pnpm build',
    ]);
    expect(commandsOf('integration')).toEqual([
      'pnpm install --frozen-lockfile',
      'pnpm build',
      'pnpm exec vitest run --project integration --reporter=verbose',
    ]);
    expect(commandsOf('web')).toEqual([
      'pnpm install --frozen-lockfile',
      // The browser of the version in the lockfile, and no other one.
      'pnpm exec playwright install --with-deps --only-shell chromium',
      'pnpm build',
      'sudo sysctl -w net.ipv6.conf.default.disable_ipv6=1',
      'pnpm exec vitest run --project web --project web-speed --reporter=verbose',
    ]);
  });

  it('DSYS-15 includes the tests of the pages, with the accessibility ones, in the integration', async () => {
    const { scripts } = JSON.parse(await readText('package.json')) as {
      scripts: Record<string, string>;
    };

    expect(scripts['test:integration']).toBe(
      'pnpm build && vitest run --project integration --project web --project web-speed',
    );
  });

  it('FUND-12 leaves out none of the projects of `pnpm test:integration`', async () => {
    const { scripts } = JSON.parse(await readText('package.json')) as {
      scripts: Record<string, string>;
    };
    const projectsOf = (command: string) =>
      [...command.matchAll(/--project (\S+)/g)].map(([, project]) => project).sort();

    const commands = [...commandsOf('integration'), ...commandsOf('web')].join('\n');
    expect(projectsOf(commands)).toEqual(projectsOf(scripts['test:integration']!));
  });

  it('FUND-12 skips no job in a pull request and forgives no failure', () => {
    // GitHub counts a skipped job as a success, so a condition could let a defect in.
    const conditions = jobs.flatMap(([name, job]) => (job.if ? [[name, job.if]] : []));
    expect(conditions).toEqual([['commits', "github.event_name == 'pull_request'"]]);
    const stepConditions = steps.flatMap((step) => step.if ?? []);
    expect(stepConditions.filter((condition) => condition !== 'failure()')).toEqual([]);
    expect(text).not.toMatch(/continue-on-error|needs:|\|\| true/);
    expect(workflow.concurrency['cancel-in-progress']).toBe(
      "${{ github.event_name == 'pull_request' }}",
    );
  });

  it('FUND-13 applies every migration to an empty PostgreSQL', () => {
    expect(commandsOf('database').slice(0, 3)).toEqual([
      'pnpm install --frozen-lockfile',
      // The service of compose.yaml: the same version and the same script that creates the roles.
      'docker compose up --detach --wait postgres',
      'pnpm --filter @florize/api migrate:local',
    ]);
    expect(compose.services.postgres.image).toMatch(/^postgres:\d+\.\d+-alpine$/);
    expect(compose.services.postgres.volumes).toContainEqual(
      expect.objectContaining({ source: './infra/postgres/init/01-roles.sh' }),
    );
    // Any other PostgreSQL in the file has to be the same one.
    const images = text.match(/\bpostgres:[\w.-]+/g) ?? [];
    expect(images.filter((image) => image !== compose.services.postgres.image)).toEqual([]);
  });

  it('FUND-17 requires every job, by its exact name, before a merge', async () => {
    const ruleset = JSON.parse(
      await readText('.github/rulesets/protected-branches.json'),
    ) as Ruleset;
    const rule = ruleset.rules.find(({ type }) => type === 'required_status_checks');
    const required = rule?.parameters?.required_status_checks ?? [];

    // A name that no job has would leave every pull request waiting forever.
    expect(required.map(({ context }) => context).sort()).toEqual(
      Object.keys(workflow.jobs).sort(),
    );
    // 15368 is GitHub Actions: a result sent by anything else does not count.
    for (const check of required) expect(check.integration_id, check.context).toBe(15368);
  });

  it('FUND-24 looks for tables without isolation after the migrations', () => {
    expect(commandsOf('database').at(-1)).toBe(
      'node --env-file=infra/local.env apps/api/scripts/check-rls.ts',
    );
  });

  it('FUND-14 starts the environment from a clean copy and confirms the six services', () => {
    const { steps } = workflow.jobs.stack ?? { steps: [] };
    const start = steps.findIndex((step) => step.run === 'node scripts/up.ts');

    // Only the prerequisites of the README come before: the copy, Node.js and Docker.
    expect(steps.slice(0, start).map(({ uses }) => uses?.split('@')[0])).toEqual([
      'actions/checkout',
      'actions/setup-node',
    ]);
    const confirmation = steps[start + 1]?.run ?? '';
    expect(confirmation).toContain(`printf '%s healthy\\n' ${SERVICES.join(' ')})`);
    expect(confirmation).toContain("docker compose ps --format '{{.Service}} {{.Health}}'");
    expect(commandsOf('stack').slice(2)).toEqual([
      'docker compose stop',
      'pnpm install --frozen-lockfile',
      'pnpm exec playwright install --with-deps --only-shell chromium',
      'pnpm test:stack --reporter=verbose',
    ]);
    // Without the logs, a failure in the CI cannot be investigated.
    const onFailure = steps.filter((step) => step.if === 'failure()').map(({ run }) => run);
    expect(onFailure.join()).toContain('docker compose logs');
  });

  it('FUND-19 uses no credential and can only read the repository', () => {
    expect(text).not.toMatch(/secrets|github\.token|GITHUB_TOKEN|password/i);
    expect(workflow.permissions).toEqual({ contents: 'read' });
    expect(text.match(/permissions:/g)).toHaveLength(1);

    const checkouts = steps.filter((step) => step.uses?.startsWith('actions/checkout@'));
    expect(checkouts.map(({ job }) => job)).toEqual(Object.keys(workflow.jobs));
    for (const { job, with: options } of checkouts) {
      expect(options?.['persist-credentials'], job).toBe(false);
    }
  });

  it('FUND-19 runs only actions pinned by commit, with the version in a comment', () => {
    const lines = text.split('\n').filter((line) => /\buses:/.test(line));

    expect(lines.length).toBeGreaterThan(0);
    expect(lines).toHaveLength(steps.filter((step) => step.uses).length);
    for (const line of lines) {
      expect(line).toMatch(/uses: [\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    }
  });

  it('limits the time of every job', () => {
    for (const [name, job] of jobs) {
      expect(job['timeout-minutes'], name).toBeGreaterThan(0);
      expect(job['timeout-minutes'], name).toBeLessThanOrEqual(30);
    }
  });

  it('refuses commits outside the format', () => {
    const step = steps.find(({ name }) => name === 'Check the commits');

    expect(step?.job).toBe('commits');
    expect(step?.env).toEqual({
      BASE_SHA: '${{ github.event.pull_request.base.sha }}',
      HEAD_SHA: '${{ github.event.pull_request.head.sha }}',
    });
    expect(step?.run).toBe('pnpm exec commitlint --from "$BASE_SHA" --to "$HEAD_SHA" --verbose');
    // Without the whole history, the commits of the pull request are not there to be read.
    const checkout = steps.find(({ job, uses }) => job === 'commits' && uses?.includes('checkout'));
    expect(checkout?.with?.['fetch-depth']).toBe(0);
  });

  it('refuses a title outside the format and never runs what is written in it', () => {
    const step = steps.find(({ name }) => name === 'Check the title');
    expect(step?.job).toBe('commits');
    expect(step?.env).toEqual({ PR_TITLE: '${{ github.event.pull_request.title }}' });
    // An expression is replaced before the shell starts, so its text would become a command.
    for (const { name, run } of steps) expect(run ?? '', name).not.toContain('${{');

    const check = (title: string) =>
      spawnSync('bash', ['-e', '-c', step?.run ?? ''], {
        cwd: ROOT,
        env: { ...process.env, PR_TITLE: title },
        encoding: 'utf8',
      });
    expect(check('feat(api): add health endpoint').status).toBe(0);
    expect(check('Add health endpoint').status).toBe(1);
    const attack = check('$(echo injected) `echo injected`"; echo injected; "');
    expect(attack.status).toBe(1);
    expect(attack.stdout.split('\n')).not.toContain('injected');
    // It starts commitlint three times, which takes long on a busy machine.
  }, 30_000);
});
