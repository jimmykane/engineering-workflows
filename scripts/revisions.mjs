import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decisions, packet } from './guidance.mjs';

const commit = /^[0-9a-f]{40}$/;

async function readPull(repository, number) {
  const response = await fetch('https://api.github.com/repos/' + repository + '/pulls/' + number, {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' },
    redirect: 'error', signal: AbortSignal.timeout(15_000),
  });

  assert.ok(response.ok, 'Cannot verify the pull request with GitHub.');

  return response.json();
}

// Both jobs run the trusted workflow checkout. Only fixed labels, numbers and commit IDs cross the approval boundary.
export async function resolveRevisions(input, directory, getPull = readPull) {
  const { GITHUB_REPOSITORY: repo, PR_NUMBER: number, CASE_ID: id, EVAL_ENVIRONMENT: environment } = input;
  assert.equal(input.GITHUB_REF, 'refs/heads/main', 'Start the workflow from main.');
  assert.ok(decisions.some(item => item.id === id), 'Unknown workflow case.');
  assert.ok(['none', 'openai_hosted'].includes(environment), 'Unknown session environment.');

  const git = (...args) => execFileSync('git', ['-C', directory, ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

  const verify = sha => {
    assert.match(sha, commit, 'Supply full lowercase commit SHAs.');
    assert.equal(git('cat-file', '-t', sha), 'commit', 'Expected a commit.');
  };

  const trusted = git('show-ref', '--verify', '--hash', 'refs/remotes/origin/main');
  assert.equal(input.GITHUB_SHA, trusted, 'The trusted main branch moved. Start a new comparison.');
  let baseline = input.BASELINE;
  let candidate = input.CANDIDATE;
  let target;

  if (number) {
    assert.match(number, /^[1-9][0-9]{0,9}$/, 'Supply a positive PR number without #.');
    assert.ok(!baseline && !candidate, 'Use either a PR number or two commit SHAs.');
    const pr = await getPull(repo, number);
    assert.ok(pr.number === Number(number) && pr.state === 'open' && pr.merged === false, 'Select an open PR.');
    assert.ok(pr.head?.repo?.full_name === repo && pr.base?.repo?.full_name === repo, 'Only same-repository PRs are eligible.');
    assert.ok(pr.base.ref === 'main', 'Select a PR targeting main.');
    assert.ok(pr.head.ref && String(pr.head.ref) === pr.head.ref, 'Missing PR source branch.');
    git('check-ref-format', 'refs/heads/' + pr.head.ref);
    const remoteTip = branch => git('show-ref', '--verify', '--hash', 'refs/remotes/origin/' + branch);
    verify(pr.head.sha);
    assert.ok(remoteTip(pr.head.ref) === pr.head.sha, 'PR source branch moved. Start a new comparison.');
    // The PR API may report an older base SHA. Pin the target fetched by this job.
    const tip = remoteTip(pr.base.ref);
    verify(tip);
    candidate = pr.head.sha;
    baseline = git('merge-base', '--all', tip, candidate);
    assert.match(baseline, commit, 'Expected exactly one common ancestor.');
    target = { number, branch: pr.base.ref, tip };
  } else {
    for (const sha of [baseline, candidate]) {
      verify(sha);
      const branches = git('branch', '--remotes', '--contains', sha, '--format=%(refname)', 'origin/main');
      assert.ok(branches === 'refs/remotes/origin/main', 'Use commits in main history.');
    }
  }

  assert.notEqual(baseline, candidate, 'Select two different revisions.');
  assert.ok(packet(directory, baseline, id) !== packet(directory, candidate, id), 'No guidance changed for this case.');

  return { baseline, candidate, target, id, trusted, environment };
}

export async function checkRequest(mode, input, directory, getPull) {
  assert.ok(['plan', 'verify'].includes(mode));
  const plan = await resolveRevisions(input, directory, getPull);
  const revisions = JSON.stringify(plan);
  const { target, baseline, candidate, id } = plan;

  if (mode === 'verify') {
    assert.equal(revisions, input.APPROVED_PLAN, 'The comparison changed. Start a new comparison for approval.');
    appendFileSync(input.GITHUB_OUTPUT, 'baseline=' + baseline + '\ncandidate=' + candidate + '\n');

    return;
  }

  const source = target ? 'PR #' + target.number + ' into ' + target.branch : 'Committed revisions';
  appendFileSync(input.GITHUB_OUTPUT, 'revisions=' + revisions + '\n');
  appendFileSync(input.GITHUB_STEP_SUMMARY, [
    '### ' + source, '', id, '', '**Before** `' + baseline + '`', '', '**After** `' + candidate + '`', '',
    plan.environment === 'openai_hosted' ? 'Two small OpenAI sandboxes with networking disabled. Sandbox charges apply.' : 'No sandbox.',
    '', 'Each session has a $1 spend limit.', '',
    'Review the [diff](https://github.com/' + input.GITHUB_REPOSITORY + '/compare/' + baseline + '..' + candidate
      + ') before approving two model sessions.', '',
  ].join('\n'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await checkRequest(process.argv[2], process.env, process.cwd());
  } catch (error) {
    // Git and API errors may include untrusted input. Never print their payloads in the public workflow.
    console.error(error instanceof assert.AssertionError && !error.generatedMessage ? error.message : 'Unable to verify the selected revisions.');
    process.exitCode = 1;
  }
}
