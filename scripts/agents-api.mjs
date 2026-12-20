// Decision-only Agents adapter adapted from Quantified Self's workflow evaluator.
import { setTimeout as delay } from 'node:timers/promises';

export const hostedModel = 'gpt-6.2-sol';
const sessionCents = 100;
const endpoint = 'https://api.openai.com/v1/agents/sessions';

// Never print server messages, session IDs, prompts, model output or session details.
export class AgentsError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function requireValue(value, reason) {
  if (!value) throw new AgentsError(reason);
}

function identifier(value) {
  requireValue(value && String(value) === value && /^[a-zA-Z0-9_-]{1,180}$/.test(value), 'Invalid Agents API identifier');

  return value;
}

function requestBody(prompt, metadata, environment) {
  return {
    agent: { model: hostedModel, tools: [], multi_agent: { enabled: false } },
    environment: environment === 'openai_hosted'
      ? { type: 'openai_hosted', container_size: 'small', network: { access: 'disabled' } }
      : { type: 'none' },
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

async function httpFailure(operation, response) {
  const details = ['Agents API ' + operation, 'HTTP ' + response.status];
  const requestId = response.headers.get('x-request-id');
  const data = await boundedBody(response, 64 * 1024).catch(() => null);
  let error;
  try { error = data && JSON.parse(data.toString('utf8'))?.error; } catch { /* No public response body. */ }
  if (!error) details.push('no structured API error');
  const codes = ['invalid_api_key', 'invalid_request_error', 'insufficient_permissions', 'insufficient_scope',
    'permission_denied', 'permission_error', 'model_not_found', 'unsupported_country_region_territory',
    'insufficient_quota', 'billing_hard_limit_reached', 'rate_limit_exceeded', 'server_error'];
  const code = [error?.code, error?.type].find(value => codes.includes(value));
  if (code) details.push(code);
  if (['agent', 'environment', 'input', 'metadata', 'spend_control', 'stream', 'agent.model', 'agent.tools',
    'environment.network', 'environment.container_size', 'environment.files', 'spend_control.limit'].includes(error?.param)) {
    details.push('field ' + error.param);
  }
  if (requestId && /^req_[a-f0-9]{32}$/.test(requestId)) details.push('request ' + requestId);
  return new AgentsError(details.join(' · '), response.status);
}

function transport(key, send) {
  return async (operation, path, method = 'GET', body) => {
    try {
      const response = await send(endpoint + path, {
        method, redirect: 'error', signal: AbortSignal.timeout(45_000),
        headers: { Authorization: 'Bearer ' + key, 'OpenAI-Beta': 'agents=v1', 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      if (!response.ok) throw await httpFailure(operation, response);
      if (path.endsWith('/events')) return;
      const data = await boundedBody(response, 4 * 1024 * 1024);
      return JSON.parse(data.toString('utf8'));
    } catch (error) {
      if (error instanceof AgentsError) throw error;
      throw new AgentsError('Agents API ' + operation + ' failed without a usable response');
    }
  };
}

async function list(request, path, resource) {
  const page = await request('read ' + resource, path + '/' + resource + '?order=asc&limit=100');
  requireValue(Array.isArray(page.data) && page.has_more === false, 'Missing or truncated Agents API evidence');

  return page.data;
}

async function finish(request, path, id, wait) {
  // A timed-out job may leave an active turn. Cancel only this invocation's session.
  try {
    const deleted = await request('delete session', path, 'DELETE');
    requireValue(deleted.id === id && deleted.deleted, 'Agents API cleanup unconfirmed');
  } catch (error) {
    if (error.status !== 409) throw error;
    await request('cancel turn', path + '/events', 'POST', { events: [{ type: 'agent.session.input.cancel' }] });
    await wait(2000);
    const deleted = await request('delete session', path, 'DELETE');
    requireValue(deleted.id === id && deleted.deleted, 'Agents API cleanup unconfirmed');
  }
}

export function agentsClient(key, runId, { send = fetch, wait = delay, environment = 'none' } = {}) {
  requireValue(key && /^\d+$/.test(runId), 'Missing protected key or GitHub run ID');
  requireValue(['none', 'openai_hosted'].includes(environment), 'Unsupported session environment');
  const request = transport(key, send);
  let attempts = 0;

  return async prompt => {
    requireValue(++attempts <= 2, 'Unsupported Agents API trial');
    const metadata = { github_run: runId, side: attempts === 1 ? 'before' : 'after' };
    const body = requestBody(prompt, metadata, environment);
    // Session creation is not idempotent. Never retry a POST, even on a lost response.
    const created = await request('create session', '', 'POST', body);
    const path = '/' + identifier(created.id);
    let failure;

    try {
      const deadline = Date.now() + 6 * 60_000;
      let session = created;
      let turn;

      for (;;) {
        requireValue(session.id === created.id && session.agent?.model === hostedModel
          && session.spend_control?.limit === sessionCents && session.environment?.type === environment
          && (environment === 'none' || (session.environment.network?.access === 'disabled' && session.environment.container_size === 'small')),
          'Agents API configuration mismatch');
        requireValue(['in_progress', 'idle'].includes(session.status), 'Agents API session failed, blocked or over budget');

        if (session.status === 'idle') {
          const turns = await list(request, path, 'turns');
          requireValue(turns.length <= 1, 'Unexpected extra agent turn');
          [turn] = turns;

          if (turn) {
            requireValue(turn.session_id === created.id && turn.subagent_id === null && turn.status === 'completed', 'Incomplete Agents API turn');
            break;
          }
        }

        requireValue(Date.now() < deadline, 'Agents API session timed out');
        await wait(3000);
        session = await request('poll session', path);
      }

      const items = (await list(request, path, 'items')).filter(item => item.turn_id === identifier(turn.id));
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
    } catch (error) {
      failure = error instanceof AgentsError ? error : new AgentsError('Unable to verify the session response');
      throw failure;
    } finally {
      try {
        await finish(request, path, created.id, wait);
      } catch (cleanup) {
        if (!failure) throw cleanup;
        failure.message += '. Cleanup also failed. ' + (cleanup instanceof AgentsError ? cleanup.message : 'Deletion unconfirmed');
      }
    }
  };
}
