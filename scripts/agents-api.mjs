// Decision-only Agents adapter adapted from Quantified Self's workflow evaluator.
import { setTimeout as delay } from 'node:timers/promises';

export const hostedModel = 'gpt-6.2-sol';
const sessionCents = 100;
const endpoint = 'https://api.openai.com/v1/agents/sessions';

// Never print server messages, session IDs, prompts, model output or session details.
export class AgentsError extends Error {}

function requireValue(value, reason) {
  if (!value) throw new AgentsError(reason);
}

function identifier(value) {
  requireValue(value && String(value) === value && /^[a-zA-Z0-9_-]{1,180}$/.test(value), 'Invalid Agents API identifier');

  return value;
}

function requestBody(prompt, metadata) {
  return {
    agent: { model: hostedModel, tools: [], multi_agent: { enabled: false } },
    environment: { type: 'openai_hosted', container_size: 'small', network: { access: 'disabled' } },
    input: prompt, metadata, stream: false, spend_control: { limit: sessionCents },
  };
}

async function boundedBody(response, limit) {
  const chunks = [];
  let size = 0;

  for await (const chunk of response.body) {
    size += chunk.length;
    requireValue(size <= limit, 'Oversized Agents API response');
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function transport(key, send) {
  return async (path, method = 'GET', body) => {
    const response = await send(endpoint + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(45_000),
      headers: { Authorization: 'Bearer ' + key, 'OpenAI-Beta': 'agents=v1', 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });

    if (!response.ok) {
      const field = (await response.json().catch(() => null))?.error?.param;

      const hint = ['agent', 'environment', 'input', 'metadata', 'spend_control', 'stream', 'agent.model', 'agent.tools',
        'environment.network', 'environment.container_size', 'environment.files', 'spend_control.limit'].includes(field)
        ? ' for ' + field : '';

      throw new AgentsError('Agents API HTTP ' + response.status + hint);
    }

    if (path.endsWith('/events')) return;
    const data = await boundedBody(response, 4 * 1024 * 1024);

    return JSON.parse(data.toString('utf8'));
  };
}

async function list(request, path) {
  const page = await request(path + '?order=asc&limit=100');
  requireValue(Array.isArray(page.data) && page.has_more === false, 'Missing or truncated Agents API evidence');

  return page.data;
}

function completed(turn, sessionId, turnId) {
  requireValue(turn?.id === turnId && turn.session_id === sessionId && turn.subagent_id === null
    && turn.error == null && ['queued', 'in_progress', 'completed'].includes(turn.status), 'Incomplete Agents API turn');
  return turn.status === 'completed';
}

async function finish(request, path, id, wait) {
  // A timed-out job may leave an active turn. Cancel only this invocation's session.
  try {
    const deleted = await request(path, 'DELETE');
    requireValue(deleted.id === id && deleted.deleted, 'Agents API cleanup unconfirmed');
  } catch (error) {
    if (error.message !== 'Agents API HTTP 409') throw error;
    await request(path + '/events', 'POST', { events: [{ type: 'agent.session.input.cancel' }] });
    await wait(2000);
    const deleted = await request(path, 'DELETE');
    requireValue(deleted.id === id && deleted.deleted, 'Agents API cleanup unconfirmed');
  }
}

export function agentsClient(key, runId, { send = fetch, wait = delay } = {}) {
  requireValue(key && /^\d+$/.test(runId), 'Missing protected key or GitHub run ID');
  const request = transport(key, send);
  let attempts = 0;

  return async prompt => {
    requireValue(++attempts <= 2, 'Unsupported Agents API trial');
    const metadata = { github_run: runId, side: attempts === 1 ? 'before' : 'after' };
    const body = requestBody(prompt, metadata);
    // Session creation is not idempotent. Never retry a POST, even on a lost response.
    const created = await request('', 'POST', body);
    const path = '/' + identifier(created.id);

    try {
      const deadline = Date.now() + 6 * 60_000;
      let session = created;
      let turn;
      let turnId;

      for (;;) {
        requireValue(session.id === created.id && session.agent?.model === hostedModel
          && session.spend_control?.limit === sessionCents && session.environment?.type === 'openai_hosted'
          && session.environment.container_size === 'small' && session.environment.network?.access === 'disabled',
          'Agents API configuration mismatch');
        requireValue(['in_progress', 'idle'].includes(session.status), 'Agents API session failed, blocked or over budget');

        if (session.status === 'idle') {
          const turns = await list(request, path + '/turns');
          requireValue(turns.length <= 1, 'Unexpected extra agent turn');
          if (turns.length) {
            [turn] = turns;
            turnId ??= identifier(turn?.id);
            if (completed(turn, created.id, turnId)) break;
            // An idle session can still list a pending turn. Recheck that turn without starting another.
            turn = await request(path + '/turns/' + turnId);
            if (completed(turn, created.id, turnId)) break;
          }
        }

        requireValue(Date.now() < deadline, 'Agents API session timed out');
        await wait(3000);
        session = await request(path);
      }

      const items = (await list(request, path + '/items')).filter(item => item.turn_id === turnId);
      const messages = items.filter(item => item.type === 'message' && item.role === 'assistant' && item.status === 'completed');
      const final = messages.at(-1);
      const answer = final?.content.filter(part => part.type === 'output_text').map(part => part.text).join('\n');
      requireValue(answer?.trim() && final.phase !== 'commentary', 'Missing completed agent answer');

      const usage = turn.usage ?? session.usage;

      return {
        answer, usedTools: items.some(item => !['message', 'reasoning'].includes(item.type)),
        metrics: {
          tokens: { input: usage?.input_tokens, cached: usage?.input_tokens_details?.cached_tokens, output: usage?.output_tokens },
          recordedCents: session.spend_control.consumed,
        },
      };
    } finally {
      await finish(request, path, created.id, wait);
    }
  };
}
