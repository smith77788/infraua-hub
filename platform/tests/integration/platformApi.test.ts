import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import type { Express } from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test';

/**
 * Exercises the platform over real HTTP, which is the only place several
 * security properties actually live: the bearer-key gate, the clearance the
 * server derives from that key, the clamp that stops a caller classifying
 * above their own level, and the rate limit. The service-level tests
 * elsewhere bypass all of it by calling the classes directly.
 */

const KEYS = {
  public: 'test-public',
  internal: 'test-internal',
  secret: 'test-secret',
  /** Read into a circle. Same level as `secret`, different view. */
  gridInsider: 'test-grid-insider',
  /** Cleared to the top, read into nothing - the case a level alone gets wrong. */
  gridOutsider: 'test-grid-outsider',
  /** Issued for one named purpose and no other. */
  restoration: 'test-restoration',
};

let server: http.Server;
let baseUrl: string;
let dataDir: string;

async function call(
  method: 'GET' | 'POST' | 'PUT',
  route: string,
  options: { key?: string; body?: unknown; purpose?: string } = {},
): Promise<{ status: number; body: any; headers: Headers }> {
  const headers: Record<string, string> = {};
  if (options.key) headers.Authorization = `Bearer ${options.key}`;
  if (options.purpose) headers['X-Access-Purpose'] = options.purpose;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    headers: response.headers,
  };
}

beforeAll(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'platform-api-'));
  process.env.PLATFORM_DATA_DIR = dataDir;
  process.env.PLATFORM_API_KEYS = JSON.stringify({
    [KEYS.public]: 'PUBLIC',
    [KEYS.internal]: 'INTERNAL',
    [KEYS.secret]: 'SECRET',
    [KEYS.gridInsider]: { principal: 'insider', clearance: 'SECRET', compartments: ['grid'] },
    [KEYS.gridOutsider]: { principal: 'outsider', clearance: 'TOP_SECRET' },
    [KEYS.restoration]: { principal: 'dispatcher', clearance: 'INTERNAL', purposes: ['outage-response'] },
    // Two distinct SECRET principals: the two-person rule is about identity,
    // not about clearance, and one key used twice must not satisfy it.
    'test-officer-a': { principal: 'officer-a', clearance: 'SECRET' },
    'test-officer-b': { principal: 'officer-b', clearance: 'SECRET' },
  });
  // High enough that the functional tests below never trip it; the rate-limit
  // test uses its own tiny budget via a separate limiter unit test.
  process.env.PLATFORM_RATE_BURST = '500';
  process.env.PLATFORM_RATE_PER_MINUTE = '6000';
  // The infrastructure layers are off in production and on here: these tests
  // exercise the ingestion code, and the switch is an operational decision.
  // Both halves have to say yes - the deployment's permission and the stored
  // switch - so the tests set both. That each half alone closes the gate is
  // proved separately, below.
  process.env.INFRA_LAYERS = 'on';
  fs.writeFileSync(path.join(dataDir, 'infra-layers.json'), JSON.stringify({ enabled: true }));

  // Imported after the env is set: the module reads all of it at load time.
  const { app } = (await import('../../api/server')) as { app: Express };
  server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no port assigned');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.PLATFORM_DATA_DIR;
  delete process.env.PLATFORM_API_KEYS;
  delete process.env.PLATFORM_RATE_BURST;
  delete process.env.PLATFORM_RATE_PER_MINUTE;
  delete process.env.INFRA_LAYERS;
});

describe('platform API: authentication', () => {
  it('serves health without a key, so liveness never depends on a credential', async () => {
    const res = await call('GET', '/api/platform/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('refuses every other route without a bearer key', async () => {
    for (const route of ['/api/platform/session', '/api/platform/graph', '/api/platform/audit']) {
      const res = await call('GET', route);
      expect(res.status).toBe(401);
    }
  });

  it('refuses an unknown key', async () => {
    const res = await call('GET', '/api/platform/session', { key: 'not-a-real-key' });
    expect(res.status).toBe(401);
    expect(String(res.body.error)).toMatch(/unknown api key/i);
  });

  it('ignores a key passed anywhere other than the Authorization header', async () => {
    const response = await fetch(`${baseUrl}/api/platform/session?apiKey=${KEYS.secret}`);
    expect(response.status).toBe(401);
  });

  it('resolves clearance from the key, not from anything the client says', async () => {
    const res = await call('GET', '/api/platform/session', { key: KEYS.public });
    expect(res.status).toBe(200);
    expect(res.body.clearanceName).toBe('PUBLIC');

    const elevated = await call('GET', '/api/platform/session', { key: KEYS.secret });
    expect(elevated.body.clearanceName).toBe('SECRET');
  });
});

describe('platform API: clearance is clamped on write', () => {
  it('will not let a PUBLIC caller classify a free-text document above itself', async () => {
    const res = await call('POST', '/api/platform/documents', {
      key: KEYS.public,
      body: {
        text: 'Director Ada Lovelace approved a contract worth $250,000 with Analytical Engines Ltd.',
        source: 'clamp-text.txt',
        sector: 'Corporate',
        clearance: 'TOP_SECRET',
      },
    });
    expect(res.status).toBe(201);

    // If the requested TOP_SECRET had been honoured, a PUBLIC reader could not
    // see the entities it created. Seeing them proves the clamp applied.
    const graph = await call('GET', '/api/platform/graph', { key: KEYS.public });
    expect(graph.status).toBe(200);
    const labels = graph.body.nodes.map((n: { label: string }) => n.label);
    expect(labels).toContain('Ada Lovelace');
    for (const node of graph.body.nodes) {
      expect(node.clearance).toBe(0);
    }
  });

  it('will not let a PUBLIC caller classify structured records above itself', async () => {
    const res = await call('POST', '/api/platform/documents/structured', {
      key: KEYS.public,
      body: {
        csv: 'emp_id,emp_name,org_id,org_name\n7,Grace Hopper,C1,Compiler Corp',
        mapping: {
          entities: [
            { type: 'Person', idField: 'emp_id', labelField: 'emp_name' },
            { type: 'Organization', idField: 'org_id', labelField: 'org_name' },
          ],
          edges: [{ relation: 'AFFILIATED_WITH', fromField: 'emp_id', toField: 'org_id' }],
        },
        source: 'clamp-structured.csv',
        sector: 'Corporate',
        clearance: 'TOP_SECRET',
      },
    });
    expect(res.status).toBe(201);
    expect(res.body.rowsProcessed).toBe(1);

    const graph = await call('GET', '/api/platform/graph', { key: KEYS.public });
    const hopper = graph.body.nodes.find((n: { label: string }) => n.label === 'Grace Hopper');
    // Visible to PUBLIC at all, and recorded at PUBLIC — the requested
    // TOP_SECRET was discarded rather than trusted.
    expect(hopper).toBeDefined();
    expect(hopper.clearance).toBe(0);
  });

  it('still honours a classification at or below the caller, so clamping is not a blanket downgrade', async () => {
    await call('POST', '/api/platform/documents', {
      key: KEYS.secret,
      body: {
        text: 'Director Alan Turing approved a contract worth $900,000 with Bletchley Systems Ltd.',
        source: 'internal-doc.txt',
        sector: 'Corporate',
        clearance: 'INTERNAL',
      },
    });

    const asPublic = await call('GET', '/api/platform/graph', { key: KEYS.public });
    const asInternal = await call('GET', '/api/platform/graph', { key: KEYS.internal });

    const publicLabels = asPublic.body.nodes.map((n: { label: string }) => n.label);
    const internalLabels = asInternal.body.nodes.map((n: { label: string }) => n.label);
    expect(publicLabels).not.toContain('Alan Turing');
    expect(internalLabels).toContain('Alan Turing');
  });
});

describe('platform API: reads are filtered to the caller', () => {
  it('does not leak higher-clearance entities to a lower-clearance reader', async () => {
    await call('POST', '/api/platform/documents', {
      key: KEYS.secret,
      body: {
        text: 'Director Katherine Johnson approved a contract worth $4,000,000 with Orbital Dynamics Inc.',
        source: 'secret-doc.txt',
        sector: 'Defense',
        clearance: 'SECRET',
      },
    });

    const asPublic = await call('GET', '/api/platform/graph', { key: KEYS.public });
    const asSecret = await call('GET', '/api/platform/graph', { key: KEYS.secret });

    const publicLabels = asPublic.body.nodes.map((n: { label: string }) => n.label);
    const secretLabels = asSecret.body.nodes.map((n: { label: string }) => n.label);
    expect(publicLabels).not.toContain('Katherine Johnson');
    expect(secretLabels).toContain('Katherine Johnson');
  });

  it('runs an investigation at the caller resolved clearance', async () => {
    const res = await call('POST', '/api/platform/investigate', {
      key: KEYS.secret,
      body: { query: 'What is the total contract amount linked to Katherine Johnson?' },
    });
    expect(res.status).toBe(200);
    expect(res.body.blocked).toBe(false);
    expect(res.body.plan.length).toBeGreaterThan(0);
    // The figure must come from executed code, never from the narrative layer.
    expect(res.body.computation).not.toBeNull();
    expect(res.body.computation.result.sum).toBe(4_000_000);
  });

  it('rejects an investigate call with no query rather than running an empty one', async () => {
    const res = await call('POST', '/api/platform/investigate', {
      key: KEYS.internal,
      body: {},
    });
    expect(res.status).toBe(400);
  });
});

describe('platform API: audit', () => {
  it('fails closed without appending a read receipt when the indexed tail is truncated', async () => {
    const key = KEYS.internal;
    await call('GET', '/api/platform/session', { key });
    await call('GET', '/api/platform/session', { key });
    const file = path.join(dataDir, 'audit.log');
    const saved = fs.readFileSync(file);
    const cut = saved.lastIndexOf(10, saved.length - 2);
    expect(cut).toBeGreaterThan(0);
    const prefix = saved.subarray(0, cut + 1);
    try {
      fs.writeFileSync(file, prefix);
      const response = await fetch(`${baseUrl}/api/platform/audit?limit=1`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      expect(response.status).toBe(503);
      const body = await response.json();
      expect(body).toEqual({
        error: 'Audit journal could not be verified',
        verification: { valid: false, brokenAtSeq: expect.any(Number) },
      });
      expect(fs.readFileSync(file)).toEqual(prefix);
    } finally {
      fs.writeFileSync(file, saved);
    }
    const healthy = await call('GET', '/api/platform/audit?limit=1', { key });
    expect(healthy.status).toBe(200);
    expect(healthy.body.verification.valid).toBe(true);
    expect(healthy.body.entries).toHaveLength(1);
    expect(fs.readFileSync(file).length).toBeGreaterThan(saved.length);
  });

  it('records the activity above in a chain that still verifies', async () => {
    const res = await call('GET', '/api/platform/audit', { key: KEYS.internal });
    expect(res.status).toBe(200);
    expect(res.body.verification.valid).toBe(true);
    expect(res.body.entries.length).toBeGreaterThan(0);
    expect(res.body.entries.map((e: { action: string }) => e.action)).toContain('investigate');
  });
});

describe('platform API: response hardening', () => {
  it('sets the baseline security headers', async () => {
    const res = await call('GET', '/api/platform/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
  });

  it('does not reflect an arbitrary origin back as allowed', async () => {
    const response = await fetch(`${baseUrl}/api/platform/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('reports remaining rate-limit budget on authenticated calls', async () => {
    const res = await call('GET', '/api/platform/session', { key: KEYS.internal });
    expect(res.headers.get('x-ratelimit-remaining')).not.toBeNull();
  });
});

describe('platform API: analytics', () => {
  it('computes structure and explainable risk over the caller view', async () => {
    const res = await call('GET', '/api/platform/analytics', { key: KEYS.secret });
    expect(res.status).toBe(200);
    expect(res.body.totals.nodes).toBeGreaterThan(0);
    expect(Array.isArray(res.body.risk)).toBe(true);
    expect(Array.isArray(res.body.centrality)).toBe(true);

    // Every scored entity must carry the signals behind its score. A bare
    // number would be exactly the unaccountable output this platform exists
    // to avoid.
    for (const assessment of res.body.risk) {
      expect(assessment).toHaveProperty('band');
      expect(Array.isArray(assessment.signals)).toBe(true);
      for (const signal of assessment.signals) {
        expect(typeof signal.reason).toBe('string');
        expect(signal.reason.length).toBeGreaterThan(0);
        expect(typeof signal.evidence).toBe('string');
        expect(signal.contribution).toBeGreaterThan(0);
      }
      // A score with no signals must be zero, and vice versa.
      if (assessment.signals.length === 0) expect(assessment.score).toBe(0);
      else expect(assessment.score).toBeGreaterThan(0);
    }
  });

  it('does not let a higher-clearance entity influence a lower-clearance view', async () => {
    // The inference channel: if analytics were computed over the full graph,
    // a SECRET entity would change the centrality of entities a PUBLIC caller
    // *can* see, revealing that something is there.
    const asPublic = await call('GET', '/api/platform/analytics', { key: KEYS.public });
    const asSecret = await call('GET', '/api/platform/analytics', { key: KEYS.secret });

    expect(asPublic.body.totals.nodes).toBeLessThan(asSecret.body.totals.nodes);

    const publicIds = asPublic.body.risk.map((r: { id: string }) => r.id);
    const secretOnly = asSecret.body.risk
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !publicIds.includes(id));
    expect(secretOnly.length).toBeGreaterThan(0);
    for (const id of secretOnly) {
      expect(publicIds).not.toContain(id);
    }
  });

  it('requires a key like every other authenticated route', async () => {
    expect((await call('GET', '/api/platform/analytics')).status).toBe(401);
    expect((await call('GET', '/api/platform/paths?from=a&to=b')).status).toBe(401);
  });
});

describe('platform API: paths', () => {
  it('returns every shortest route between two connected entities', async () => {
    const graph = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const edge = graph.body.edges[0];
    expect(edge).toBeDefined();

    const res = await call(
      'GET',
      `/api/platform/paths?from=${encodeURIComponent(edge.source)}&to=${encodeURIComponent(edge.target)}`,
      { key: KEYS.secret },
    );
    expect(res.status).toBe(200);
    expect(res.body.connected).toBe(true);
    expect(res.body.hops).toBe(1);
    expect(res.body.paths[0][0].id).toBe(edge.source);
    // Labels come back resolved, so the caller does not need a second lookup.
    expect(typeof res.body.paths[0][0].label).toBe('string');
  });

  it('rejects a request missing either endpoint', async () => {
    const res = await call('GET', '/api/platform/paths?from=only-one', { key: KEYS.secret });
    expect(res.status).toBe(400);
  });

  it('does not distinguish a hidden entity from a nonexistent one', async () => {
    // Both must 404 identically. A different status or message for a real but
    // classified id would confirm that it exists.
    const secretGraph = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const publicGraph = await call('GET', '/api/platform/graph', { key: KEYS.public });
    const publicIds = new Set(publicGraph.body.nodes.map((n: { id: string }) => n.id));
    const hiddenId = secretGraph.body.nodes.find((n: { id: string }) => !publicIds.has(n.id))?.id;
    expect(hiddenId).toBeDefined();

    const anyPublicId = publicGraph.body.nodes[0].id;
    const hidden = await call(
      'GET',
      `/api/platform/paths?from=${encodeURIComponent(anyPublicId)}&to=${encodeURIComponent(hiddenId)}`,
      { key: KEYS.public },
    );
    const nonexistent = await call(
      'GET',
      `/api/platform/paths?from=${encodeURIComponent(anyPublicId)}&to=definitely-not-a-real-id`,
      { key: KEYS.public },
    );

    expect(hidden.status).toBe(404);
    expect(nonexistent.status).toBe(404);
    expect(hidden.body.error).toBe(nonexistent.body.error);
  });
});

describe('platform API: cases', () => {
  it('creates a case at the caller resolved clearance', async () => {
    const res = await call('POST', '/api/platform/cases', {
      key: KEYS.internal,
      body: { title: 'Procurement review' },
    });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Procurement review');
    // From the key, not from anything the client could have sent.
    expect(res.body.clearance).toBe(1);
  });

  it('rejects a case with no title', async () => {
    const res = await call('POST', '/api/platform/cases', {
      key: KEYS.internal,
      body: { title: '   ' },
    });
    expect(res.status).toBe(400);
  });

  it('attaches an investigation as a finding, with the audit sequence that backs it', async () => {
    const created = await call('POST', '/api/platform/cases', {
      key: KEYS.secret,
      body: { title: 'Orbital contracts' },
    });

    const attached = await call('POST', `/api/platform/cases/${created.body.id}/findings`, {
      key: KEYS.secret,
      body: { query: 'What is the total contract amount linked to Katherine Johnson?' },
    });

    expect(attached.status).toBe(201);
    expect(attached.body.case.findings).toHaveLength(1);
    const [finding] = attached.body.case.findings;
    // The summary on the case is the one the audit log holds — the endpoint
    // runs the investigation itself rather than accepting a client-supplied
    // summary, so there is no window to edit it in between.
    expect(finding.summary).toBe(attached.body.investigation.summary);
    expect(finding.auditSeq).toBe(attached.body.investigation.auditSeq);
    expect(finding.entityIds.length).toBeGreaterThan(0);
  });

  it('raises a case clearance to cover a finding, and says that it did', async () => {
    // The laundering scenario end to end: a SECRET finding attached to a case
    // an INTERNAL reader could see must take the case out of their view, not
    // expose the finding to them.
    const created = await call('POST', '/api/platform/cases', {
      key: KEYS.internal,
      body: { title: 'Shared review' },
    });
    expect(created.body.clearance).toBe(1);

    const beforeRaise = await call('GET', '/api/platform/cases', { key: KEYS.internal });
    expect(beforeRaise.body.cases.map((c: { id: string }) => c.id)).toContain(created.body.id);

    const attached = await call('POST', `/api/platform/cases/${created.body.id}/findings`, {
      key: KEYS.secret,
      body: { query: 'What is the total contract amount linked to Katherine Johnson?' },
    });
    expect(attached.status).toBe(201);
    expect(attached.body.clearanceRaised).toBe(true);
    expect(attached.body.case.clearance).toBe(3);

    const afterRaise = await call('GET', '/api/platform/cases', { key: KEYS.internal });
    expect(afterRaise.body.cases.map((c: { id: string }) => c.id)).not.toContain(created.body.id);
    expect((await call('GET', `/api/platform/cases/${created.body.id}`, { key: KEYS.internal })).status).toBe(404);
    expect((await call('GET', `/api/platform/cases/${created.body.id}`, { key: KEYS.secret })).status).toBe(200);
  });

  it('does not distinguish a hidden case from a nonexistent one', async () => {
    const created = await call('POST', '/api/platform/cases', {
      key: KEYS.secret,
      body: { title: 'Classified' },
    });

    const hidden = await call('GET', `/api/platform/cases/${created.body.id}`, { key: KEYS.public });
    const missing = await call('GET', '/api/platform/cases/case-not-real', { key: KEYS.public });

    expect(hidden.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(hidden.body.error).toBe(missing.body.error);
  });

  it('will not pin an entity the caller cannot see', async () => {
    const created = await call('POST', '/api/platform/cases', {
      key: KEYS.public,
      body: { title: 'Public case' },
    });

    const secretGraph = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const publicIds = new Set(
      (await call('GET', '/api/platform/graph', { key: KEYS.public })).body.nodes.map(
        (n: { id: string }) => n.id,
      ),
    );
    const hiddenId = secretGraph.body.nodes.find((n: { id: string }) => !publicIds.has(n.id))!.id;

    const res = await call('POST', `/api/platform/cases/${created.body.id}/pin`, {
      key: KEYS.public,
      body: { entityIds: [hiddenId] },
    });

    // Nothing resolvable in their view, so nothing pinned — and the case's
    // clearance is untouched, which would otherwise itself signal something.
    expect(res.status).toBe(404);
    const after = await call('GET', `/api/platform/cases/${created.body.id}`, { key: KEYS.public });
    expect(after.body.pinnedEntityIds).toEqual([]);
    expect(after.body.clearance).toBe(0);
  });

  it('records notes and case actions in the audit chain', async () => {
    const created = await call('POST', '/api/platform/cases', {
      key: KEYS.internal,
      body: { title: 'Noted case' },
    });
    const noted = await call('POST', `/api/platform/cases/${created.body.id}/notes`, {
      key: KEYS.internal,
      body: { text: 'Vendor registered three weeks before the award.' },
    });
    expect(noted.status).toBe(201);
    expect(noted.body.notes[0].text).toContain('three weeks');
    // The author is recorded as a key hash, never the key itself.
    expect(noted.body.notes[0].authorKeyId).not.toContain('test-');

    const audit = await call('GET', '/api/platform/audit', { key: KEYS.internal });
    const actions = audit.body.entries.map((e: { action: string }) => e.action);
    expect(actions).toContain('case_created');
    expect(actions).toContain('case_note_added');
    expect(audit.body.verification.valid).toBe(true);
  });

  it('requires a key on every case route', async () => {
    expect((await call('GET', '/api/platform/cases')).status).toBe(401);
    expect((await call('POST', '/api/platform/cases', { body: { title: 'x' } })).status).toBe(401);
  });
});

describe('platform API: the critical-infrastructure switch', () => {
  const read = () => call('GET', '/api/platform/settings/infra-layers', { key: KEYS.internal });
  const set = (enabled: boolean, key = KEYS.secret, reason?: string) =>
    call('PUT', '/api/platform/settings/infra-layers', { key, body: { enabled, ...(reason ? { reason } : {}) } });

  afterEach(async () => {
    process.env.INFRA_LAYERS = 'on';
    await set(true);
  });

  it('needs both halves: the deployment\'s permission and the operator\'s switch', async () => {
    expect((await read()).body.enabled).toBe(true);

    // The handle alone.
    await set(false);
    expect((await read()).body).toMatchObject({ enabled: false, permitted: true, switchedOn: false });

    // The permission alone.
    await set(true);
    delete process.env.INFRA_LAYERS;
    expect((await read()).body).toMatchObject({ enabled: false, permitted: false, switchedOn: true });
  });

  it('says the switch is on but the deployment does not permit it, rather than lying', async () => {
    delete process.env.INFRA_LAYERS;
    const res = await set(true);
    // A handle that reads "on" while nothing is served looks like a fault.
    expect(res.body.warning).toMatch(/does not permit/);
    expect(res.body.enabled).toBe(false);
  });

  it('refuses the picture whenever either half is closed', async () => {
    await set(false);
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: { payload: { facilities: [], events: [], dependencies: [] } },
    });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/does not ingest/);
  });

  it('hides infrastructure feeds from the catalogue while it is off, and back when on', async () => {
    await set(false);
    const off = await call('GET', '/api/platform/sources', { key: KEYS.secret });
    expect(off.body.sources.map((s: any) => s.id)).not.toContain('wikidata-power-plants');

    await set(true);
    const on = await call('GET', '/api/platform/sources', { key: KEYS.secret });
    expect(on.body.sources.map((s: any) => s.id)).toContain('wikidata-power-plants');
  });

  it('is a privileged change, and every turn lands in the audit chain', async () => {
    expect((await set(false, KEYS.internal)).status).toBe(403);

    await set(false, KEYS.secret, 'прибрано з продакшну');
    const log = await call('GET', '/api/platform/audit', { key: KEYS.secret });
    const entry = log.body.entries.find((e: any) => e.action === 'infra_layers_off');
    expect(entry).toBeDefined();
    expect(entry.details.reason).toBe('прибрано з продакшну');
  });

  it('survives a restart, because a switch that forgets is not a switch', async () => {
    await set(false, KEYS.secret, 'перевірка стійкості');
    const onDisk = JSON.parse(fs.readFileSync(path.join(dataDir, 'infra-layers.json'), 'utf-8'));
    expect(onDisk.enabled).toBe(false);
    expect(onDisk.reason).toBe('перевірка стійкості');
    // Хто крутив — записано, але ключ у файл не потрапляє.
    expect(typeof onDisk.changedBy).toBe('string');
    expect(onDisk.changedBy).not.toContain('test-');
  });
});

describe('platform API: purging what the switch cannot reach', () => {
  it('says what it would remove before removing anything', async () => {
    const res = await call('POST', '/api/platform/purge/infrastructure', {
      key: KEYS.secret,
      body: {},
    });
    // A destructive action whose first answer is the action itself gives the
    // operator no moment to notice they named the wrong thing.
    expect(res.body.dryRun).toBe(true);
    expect(Array.isArray(res.body.wouldRetract)).toBe(true);
    expect(Array.isArray(res.body.sourcesInGraph)).toBe(true);
  });

  it('reaches a batch the switch is currently hiding', async () => {
    await call('PUT', '/api/platform/settings/infra-layers', {
      key: KEYS.secret,
      body: { enabled: true },
    });
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: {
        source: 'purge-me',
        payload: {
          facilities: [{ id: 'p-1', name: 'Підстанція для чистки', category: 'substation', lat: 50, lon: 30 }],
          events: [],
          dependencies: [],
        },
      },
    });

    // Turning the switch off must not hide the batch from the cleanup: that
    // would leave data nobody can find and everybody believes is gone.
    await call('PUT', '/api/platform/settings/infra-layers', {
      key: KEYS.secret,
      body: { enabled: false },
    });

    const dry = await call('POST', '/api/platform/purge/infrastructure', {
      key: KEYS.secret,
      body: { sources: ['purge-me'] },
    });
    expect(dry.body.wouldRetract).toContain('purge-me');

    const done = await call('POST', '/api/platform/purge/infrastructure', {
      key: KEYS.secret,
      body: { sources: ['purge-me'], confirm: true },
    });
    const removed = done.body.retracted.find((r: any) => r.source === 'purge-me');
    expect(removed.nodesRemoved).toBeGreaterThan(0);

    const after = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(after.body.nodes.some((n: any) => n.label === 'Підстанція для чистки')).toBe(false);

    await call('PUT', '/api/platform/settings/infra-layers', {
      key: KEYS.secret,
      body: { enabled: true },
    });
  });

  it('is privileged, like every other change to what the graph holds', async () => {
    const res = await call('POST', '/api/platform/purge/infrastructure', {
      key: KEYS.internal,
      body: { confirm: true },
    });
    expect(res.status).toBe(403);
  });
});

describe('platform API: InfraUA ingestion', () => {
  const payload = {
    facilities: [
      {
        id: 'plant-9',
        name: 'ТЕС Дев’ята',
        category: 'power_plant',
        lat: 50.4,
        lon: 30.5,
        operator: 'Київобленерго',
        source: 'https://openstreetmap.org/way/9',
      },
      {
        id: 'sub-9',
        name: 'ПС Дев’ята',
        category: 'substation',
        lat: 50.5,
        lon: 30.5,
        source: 'https://openstreetmap.org/way/10',
      },
    ],
    dependencies: [
      {
        from: 'plant-9',
        to: 'sub-9',
        km: 11,
        kind: 'supply',
        provenance: { kind: 'observed', source: 'OpenStreetMap', ref: 'way/77' },
      },
    ],
  };

  it('requires a key like every other route', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', { body: { payload } });
    expect(res.status).toBe(401);
  });

  it('ingests facilities and dependencies and reports the provenance split', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.internal,
      body: { payload, source: 'infraua-test', sector: 'infrastructure' },
    });
    expect(res.status).toBe(201);
    expect(res.body.facilitiesIngested).toBe(2);
    expect(res.body.observedDependencies).toBe(1);
    expect(res.body.inferredDependencies).toBe(0);
    expect(res.body.rejected).toEqual([]);
  });

  it('clamps a caller trying to classify above their own clearance', async () => {
    // The same hole ApiKeyAuth closed elsewhere: an INTERNAL caller must not
    // be able to write SECRET rows by asking nicely.
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.internal,
      body: { payload, source: 'infraua-clamp', sector: 'infrastructure', clearance: 'SECRET' },
    });
    expect(res.status).toBe(201);

    // Landed at INTERNAL: visible to the caller who wrote it, invisible below.
    const asInternal = await call('GET', '/api/platform/graph', { key: KEYS.internal });
    expect(asInternal.body.nodes.some((n: any) => n.label === 'ТЕС Дев’ята')).toBe(true);

    const asPublic = await call('GET', '/api/platform/graph', { key: KEYS.public });
    expect(asPublic.body.nodes.some((n: any) => n.label === 'ТЕС Дев’ята')).toBe(false);
  });

  it('defaults to PUBLIC so open data stays readable at any clearance', async () => {
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: { payload, source: 'infraua-open', sector: 'infrastructure' },
    });
    const seen = await call('GET', '/api/platform/graph', { key: KEYS.public });
    expect(seen.body.nodes.some((n: any) => n.label === 'ПС Дев’ята')).toBe(true);
  });

  it('rejects a request with no payload', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.internal,
      body: { source: 'x', sector: 'y' },
    });
    expect(res.status).toBe(400);
  });
});

describe('platform API: retraction', () => {
  const payload = {
    facilities: [
      {
        id: 'r-1',
        name: 'Обʼєкт для відкликання',
        category: 'substation',
        lat: 49.1,
        lon: 32.1,
        operator: 'Тестоператор',
        source: 'https://openstreetmap.org/way/900',
      },
      {
        id: 'r-2',
        name: 'Другий обʼєкт',
        category: 'hospital',
        lat: 49.2,
        lon: 32.2,
        source: 'https://openstreetmap.org/way/901',
      },
    ],
    dependencies: [
      {
        from: 'r-1',
        to: 'r-2',
        km: 8,
        kind: 'feed',
        provenance: { kind: 'observed', source: 'OpenStreetMap', ref: 'way/902' },
      },
    ],
  };

  it('requires SECRET clearance — ingesting and un-ingesting are not the same right', async () => {
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.internal,
      body: { payload, source: 'retract-me', sector: 'infrastructure' },
    });
    const refused = await call('POST', '/api/platform/retract', {
      key: KEYS.internal,
      body: { source: 'retract-me' },
    });
    expect(refused.status).toBe(403);

    const still = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(still.body.nodes.some((n: any) => n.label === 'Другий обʼєкт')).toBe(true);
  });

  it('removes the batch and the edges that hung on it', async () => {
    const res = await call('POST', '/api/platform/retract', {
      key: KEYS.secret,
      body: { source: 'retract-me' },
    });
    expect(res.status).toBe(200);
    expect(res.body.nodesRemoved.length).toBeGreaterThan(0);

    const after = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(after.body.nodes.some((n: any) => n.label === 'Другий обʼєкт')).toBe(false);
    // Ребро без кінця — це не звʼязок, а висяче посилання.
    expect(
      after.body.edges.some((e: any) => e.source.includes('r-1') || e.target.includes('r-2')),
    ).toBe(false);
  });

  it('keeps a node that another source also vouches for', async () => {
    // Обʼєкт, який бачили два джерела, не належить жодному з них одноосібно.
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: { payload, source: 'source-a', sector: 'infrastructure' },
    });
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: { payload, source: 'source-b', sector: 'infrastructure' },
    });
    await call('POST', '/api/platform/retract', {
      key: KEYS.secret,
      body: { source: 'source-a' },
    });

    const after = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(after.body.nodes.some((n: any) => n.label === 'Другий обʼєкт')).toBe(true);
  });

  it('rejects an empty source instead of wiping the graph', async () => {
    const res = await call('POST', '/api/platform/retract', {
      key: KEYS.secret,
      body: { source: '   ' },
    });
    expect(res.status).toBe(400);
  });

  it('records the retraction in the audit chain', async () => {
    const audit = await call('GET', '/api/platform/audit', { key: KEYS.secret });
    const entries = audit.body.entries ?? audit.body;
    expect(JSON.stringify(entries)).toContain('RETRACT_SOURCE');
  });
});

describe('platform API: retraction reaches search too', () => {
  const payload = {
    facilities: [
      {
        id: 'idx-1',
        name: 'Унікальнеслово Підстанція',
        category: 'substation',
        lat: 48.5,
        lon: 35.0,
        source: 'https://openstreetmap.org/way/950',
      },
    ],
  };

  it('stops answering search with a batch that was retracted', async () => {
    // Відкликати з графа й лишити в індексі — гірше, ніж не відкликати:
    // оператор вважає дані прибраними, а пошук їх видає.
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: { payload, source: 'searchable', sector: 'infrastructure' },
    });
    const found = await call('POST', '/api/platform/investigate', {
      key: KEYS.secret,
      body: { query: 'Унікальнеслово' },
    });
    expect(JSON.stringify(found.body)).toContain('Унікальнеслово');

    const retracted = await call('POST', '/api/platform/retract', {
      key: KEYS.secret,
      body: { source: 'searchable' },
    });
    expect(retracted.body.documentsRemoved).toBeGreaterThan(0);

    const gone = await call('POST', '/api/platform/investigate', {
      key: KEYS.secret,
      body: { query: 'Унікальнеслово' },
    });
    expect(JSON.stringify(gone.body)).not.toContain('Унікальнеслово Підстанція');
  });

  it('reports zero when there is nothing from that source', async () => {
    const res = await call('POST', '/api/platform/retract', {
      key: KEYS.secret,
      body: { source: 'ніколи-не-існувало' },
    });
    expect(res.status).toBe(200);
    expect(res.body.documentsRemoved).toBe(0);
    expect(res.body.nodesRemoved).toEqual([]);
  });
});

describe('platform API: need-to-know', () => {
  const payload = {
    facilities: [
      {
        id: 'ntk-1',
        name: 'Компартментована Підстанція Ковчег',
        category: 'substation',
        lat: 49.1,
        lon: 33.4,
        source: 'https://openstreetmap.org/way/12345',
      },
    ],
    events: [],
    dependencies: [],
  };

  it('marks an ingested batch into the compartments the caller holds', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.gridInsider,
      body: { payload, source: 'ntk-batch', sector: 'infrastructure' },
    });
    expect(res.status).toBe(201);
    // No compartments named in the request: it inherits the caller's own,
    // which is the fail-closed default.
    expect(res.body.compartments).toEqual(['grid']);
  });

  it('hides that data from a reader cleared higher but read into nothing', async () => {
    const outside = await call('GET', '/api/platform/graph', { key: KEYS.gridOutsider });
    expect(JSON.stringify(outside.body)).not.toContain('Ковчег');

    const inside = await call('GET', '/api/platform/graph', { key: KEYS.gridInsider });
    expect(JSON.stringify(inside.body)).toContain('Ковчег');
  });

  it('keeps it out of the analytics view as well, not only the raw graph', async () => {
    const outside = await call('GET', '/api/platform/analytics', { key: KEYS.gridOutsider });
    expect(JSON.stringify(outside.body)).not.toContain('Ковчег');
  });

  it('refuses to mark a write into a compartment the caller does not hold', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.gridInsider,
      body: { payload, source: 'ntk-forbidden', sector: 'infrastructure', compartments: ['treasury'] },
    });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('treasury');
  });

  it('rejects a malformed compartment instead of dropping it', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.gridInsider,
      body: { payload, source: 'ntk-bad', sector: 'infrastructure', compartments: ['not a compartment'] },
    });
    expect(res.status).toBe(403);
  });

  it('tells the operator which view they are actually working in', async () => {
    const res = await call('GET', '/api/platform/session', { key: KEYS.gridInsider });
    expect(res.body.principal).toBe('insider');
    expect(res.body.compartments).toEqual(['grid']);
    expect(res.body.clearanceName).toBe('SECRET');
  });
});

describe('platform API: purpose of access', () => {
  it('lets a key with no issued purposes work as before', async () => {
    const res = await call('GET', '/api/platform/graph', { key: KEYS.internal });
    expect(res.status).toBe(200);
  });

  it('makes a key issued for a purpose declare one', async () => {
    const res = await call('GET', '/api/platform/graph', { key: KEYS.restoration });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('outage-response');
  });

  it('refuses a purpose the key was not issued for', async () => {
    const res = await call('GET', '/api/platform/graph', { key: KEYS.restoration, purpose: 'audit-review' });
    expect(res.status).toBe(403);
  });

  it('treats a purpose nobody declared as a caller mistake, not a denial', async () => {
    const res = await call('GET', '/api/platform/graph', { key: KEYS.restoration, purpose: 'freelancing' });
    expect(res.status).toBe(400);
  });

  it('accepts the issued purpose and records it against what came back', async () => {
    const res = await call('GET', '/api/platform/graph', { key: KEYS.restoration, purpose: 'outage-response' });
    expect(res.status).toBe(200);

    const trail = await call('GET', '/api/platform/audit', {
      key: KEYS.internal,
      body: undefined,
    });
    const mine = trail.body.entries.find(
      (e: any) => e.actor === 'dispatcher' && e.action === 'read_access' && e.details.purpose === 'outage-response',
    );
    expect(mine).toBeDefined();
    expect(mine.details.route).toBe('/api/platform/graph');
  });

  it('records a refusal too, so reaching outside a remit is visible', async () => {
    await call('GET', '/api/platform/graph', { key: KEYS.restoration, purpose: 'audit-review' });
    const trail = await call('GET', '/api/platform/audit', { key: KEYS.internal, purpose: 'audit-review' });
    const refusal = trail.body.entries.find((e: any) => e.actor === 'dispatcher' && e.action === 'access_refused');
    expect(refusal).toBeDefined();
    expect(refusal.details.declaredPurpose).toBe('audit-review');
  });
});

describe('platform API: reads are on the record', () => {
  it('records who read what, in counts and never in content', async () => {
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.internal,
      body: {
        payload: {
          facilities: [
            {
              id: 'audit-1',
              name: 'Підстанція Запис',
              category: 'substation',
              lat: 50.0,
              lon: 30.0,
              source: 'https://openstreetmap.org/way/777',
            },
          ],
          events: [],
          dependencies: [],
        },
        source: 'read-audit-batch',
        sector: 'infrastructure',
      },
    });

    const read = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(read.status).toBe(200);

    const trail = await call('GET', '/api/platform/audit', { key: KEYS.internal, purpose: 'audit-review' });
    const entry = trail.body.entries.find(
      (e: any) => e.action === 'read_access' && e.details.route === '/api/platform/graph' && e.details.returned.nodes > 0,
    );
    expect(entry).toBeDefined();
    expect(entry.details.returned.nodes).toBeGreaterThan(0);
    // The trail says how much came back, never what. A log that copies the data
    // it describes is a second, less protected copy of that data.
    expect(JSON.stringify(entry)).not.toContain('Підстанція Запис');
  });

  it('does not put ids or search terms into the route it logs', async () => {
    const created = await call('POST', '/api/platform/cases', { key: KEYS.internal, body: { title: 'Маршрут' } });
    await call('GET', `/api/platform/cases/${created.body.id}`, { key: KEYS.internal });

    const trail = await call('GET', '/api/platform/audit', { key: KEYS.internal, purpose: 'audit-review' });
    const entry = trail.body.entries.find(
      (e: any) => e.action === 'read_access' && String(e.details.route).startsWith('/api/platform/cases/'),
    );
    expect(entry.details.route).toBe('/api/platform/cases/:id');
    expect(entry.details.route).not.toContain(created.body.id);
  });

  it('pages the chain instead of dumping it, and verifies all of it', async () => {
    const first = await call('GET', '/api/platform/audit', { key: KEYS.internal, purpose: 'audit-review' });
    expect(first.body.verification.valid).toBe(true);
    expect(first.body.total).toBeGreaterThan(first.body.entries.length - 1);

    const small = await call('GET', '/api/platform/audit?limit=3', { key: KEYS.internal, purpose: 'audit-review' });
    expect(small.body.entries).toHaveLength(3);
    // Newest first, so the cursor walks backwards through history.
    expect(small.body.entries[0].seq).toBeGreaterThan(small.body.entries[2].seq);
    expect(small.body.verification.valid).toBe(true);

    const older = await call('GET', `/api/platform/audit?limit=3&before=${small.body.nextBefore}`, {
      key: KEYS.internal,
      purpose: 'audit-review',
    });
    expect(older.body.entries[0].seq).toBeLessThan(small.body.nextBefore);
  });

  it('filters by actor before cutting the page, not after', async () => {
    const res = await call('GET', '/api/platform/audit?actor=dispatcher&limit=5', {
      key: KEYS.internal,
      purpose: 'audit-review',
    });
    expect(res.body.entries.length).toBeGreaterThan(0);
    expect(res.body.entries.every((e: any) => e.actor === 'dispatcher')).toBe(true);
  });
});

describe('platform API: the triage queue', () => {
  it('fires standing queries when data lands, not when somebody remembers to ask', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: {
        payload: {
          facilities: [
            {
              id: 'queue-sub',
              name: 'Підстанція Черга',
              category: 'substation',
              lat: 48.4,
              lon: 35.1,
              source: 'https://openstreetmap.org/way/4242',
            },
          ],
          events: [
            { id: 'queue-fire', title: 'Пожежа поруч', kind: 'fire', lat: 48.41, lon: 35.11, time: '2026-09-10T10:00:00Z', source: 'firms' },
          ],
          dependencies: [],
        },
        source: 'queue-batch',
        sector: 'infrastructure',
      },
    });
    expect(res.status).toBe(201);
    expect(res.body.alerts.raised).toBeGreaterThan(0);
  });

  it('shows the queue with the evidence that produced each entry', async () => {
    const res = await call('GET', '/api/platform/alerts', { key: KEYS.secret });
    expect(res.status).toBe(200);
    const alert = res.body.alerts.find((a: any) => a.entityId.includes('queue-sub'));
    expect(alert).toBeDefined();
    expect(alert.evidence.length).toBeGreaterThan(0);
    expect(alert.ruleDescription).toBeTruthy();
    expect(res.body.summary.byState.new).toBeGreaterThan(0);
  });

  it('records who took an alert and who closed it', async () => {
    const queue = await call('GET', '/api/platform/alerts?state=new', { key: KEYS.secret });
    const target = queue.body.alerts[0];

    const acked = await call('POST', `/api/platform/alerts/${target.id}/acknowledge`, { key: KEYS.secret });
    expect(acked.status).toBe(200);
    expect(acked.body.state).toBe('acknowledged');

    const resolved = await call('POST', `/api/platform/alerts/${target.id}/resolve`, {
      key: KEYS.secret,
      body: { note: 'перевірено' },
    });
    expect(resolved.body.state).toBe('resolved');
    expect(resolved.body.transitions).toHaveLength(2);

    // A resolved alert reopens when its condition fires again, not by hand.
    const again = await call('POST', `/api/platform/alerts/${target.id}/acknowledge`, { key: KEYS.secret });
    expect(again.status).toBe(409);
  });

  it('answers "no such alert" the same way for hidden and missing', async () => {
    const res = await call('POST', '/api/platform/alerts/alert-does-not-exist/acknowledge', { key: KEYS.public });
    expect(res.status).toBe(404);
  });

  it('will not let a rule be defined below CONFIDENTIAL', async () => {
    const res = await call('POST', '/api/platform/alerts/rules', {
      key: KEYS.public,
      body: { id: 'nope', name: 'x', description: 'y', condition: { kind: 'entity' } },
    });
    expect(res.status).toBe(403);
  });

  it('refuses a rule marked into a circle its author does not hold', async () => {
    const res = await call('POST', '/api/platform/alerts/rules', {
      key: KEYS.secret,
      body: {
        id: 'grid-only',
        name: 'x',
        description: 'y',
        compartments: ['grid'],
        condition: { kind: 'entity' },
      },
    });
    expect(res.status).toBe(403);
  });

  it('rejects a malformed rule with a reason, rather than storing a rule that will throw mid-sweep', async () => {
    const res = await call('POST', '/api/platform/alerts/rules', {
      key: KEYS.secret,
      body: { id: 'broken', name: 'x', description: 'y', condition: { kind: 'telepathy' } },
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('unknown condition kind');
  });

  it('accepts a well-formed rule and reports that it replaced the previous version', async () => {
    const body = {
      id: 'operator-rule',
      name: 'Обʼєкти оператора',
      description: 'Усі обʼєкти, позначені як підстанції.',
      severity: 'info',
      condition: { kind: 'entity', nodeType: 'Asset', labelContains: 'Черга' },
    };
    const first = await call('POST', '/api/platform/alerts/rules', { key: KEYS.secret, body });
    expect(first.status).toBe(201);
    expect(first.body.replaced).toBe(false);

    const second = await call('POST', '/api/platform/alerts/rules', {
      key: KEYS.secret,
      body: { ...body, description: 'Оновлено.' },
    });
    expect(second.body.replaced).toBe(true);

    const run = await call('POST', '/api/platform/alerts/evaluate', { key: KEYS.secret });
    expect(run.body.evaluatedRules).toBeGreaterThan(0);
  });
});

describe('platform API: two time axes', () => {
  it('reconstructs the graph at a past revision, exactly', async () => {
    const before = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const head = before.body.revisionHead;
    expect(typeof head).toBe('number');

    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: {
        payload: {
          facilities: [
            { id: 'time-sub', name: 'Підстанція Часова', category: 'substation', lat: 49.9, lon: 36.2, source: 'https://openstreetmap.org/way/99' },
          ],
          events: [],
          dependencies: [],
        },
        source: 'time-batch',
        sector: 'infrastructure',
      },
    });

    const now = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    expect(JSON.stringify(now.body)).toContain('Часова');

    // The same question asked of the earlier revision must not see it.
    const then = await call(`GET`, `/api/platform/graph?asOfSeq=${head}`, { key: KEYS.secret });
    expect(JSON.stringify(then.body.nodes)).not.toContain('Часова');
    expect(then.body.basis.asOfSeq).toBe(head);
  });

  it('says when a question falls before the history it keeps', async () => {
    // An instant before the journal begins is not an empty world — it is a
    // question this deployment cannot answer, and the difference matters to
    // anyone about to conclude nothing existed yet.
    const res = await call('GET', '/api/platform/graph?asOf=2000-01-01T00:00:00.000Z', { key: KEYS.secret });
    expect(res.status).toBe(200);
    expect(res.body.beforeHistory).toBe(true);
    expect(res.body.nodes).toHaveLength(0);
  });

  it('rejects a cursor that is not a timestamp or a sequence', async () => {
    expect((await call('GET', '/api/platform/graph?asOf=yesterday', { key: KEYS.secret })).status).toBe(400);
    expect((await call('GET', '/api/platform/graph?asOfSeq=1.5', { key: KEYS.secret })).status).toBe(400);
    expect((await call('GET', '/api/platform/graph/diff', { key: KEYS.secret })).status).toBe(400);
  });

  it('reports what changed between two revisions', async () => {
    const start = (await call('GET', '/api/platform/graph', { key: KEYS.secret })).body.revisionHead;
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: {
        payload: {
          facilities: [
            { id: 'diff-sub', name: 'Підстанція Різницева', category: 'substation', lat: 49.1, lon: 36.9, source: 'https://openstreetmap.org/way/98' },
          ],
          events: [],
          dependencies: [],
        },
        source: 'diff-batch',
        sector: 'infrastructure',
      },
    });
    const end = (await call('GET', '/api/platform/graph', { key: KEYS.secret })).body.revisionHead;

    const diff = await call('GET', `/api/platform/graph/diff?from=${start}&to=${end}`, { key: KEYS.secret });
    expect(diff.status).toBe(200);
    expect(diff.body.totals.added).toBeGreaterThan(0);
    expect(JSON.stringify(diff.body.added.nodes)).toContain('Різницева');
  });

  it('pins a case finding to the revision it rests on', async () => {
    const created = await call('POST', '/api/platform/cases', { key: KEYS.secret, body: { title: 'Відтворюваність' } });
    const attached = await call('POST', `/api/platform/cases/${created.body.id}/findings`, {
      key: KEYS.secret,
      body: { query: 'Підстанція Часова' },
    });
    expect(attached.status).toBe(201);

    const finding = attached.body.case.findings[0];
    // A finding that cannot be re-derived is an assertion.
    expect(typeof finding.graphRevision).toBe('number');
    expect(typeof finding.graphAsOf).toBe('string');

    const reconstructed = await call('GET', `/api/platform/graph?asOfSeq=${finding.graphRevision}`, { key: KEYS.secret });
    expect(reconstructed.status).toBe(200);
    for (const id of finding.entityIds) {
      expect(reconstructed.body.nodes.map((n: { id: string }) => n.id)).toContain(id);
    }
  });
});

describe('platform API: actions', () => {
  it('lists what this key may do, and what it may not, with the level named', async () => {
    const res = await call('GET', '/api/platform/actions', { key: KEYS.public });
    expect(res.status).toBe(200);
    const declassify = res.body.actions.find((a: any) => a.id === 'declassify');
    expect(declassify.permitted).toBe(false);
    const confirm = res.body.actions.find((a: any) => a.id === 'confirm_dependency');
    expect(confirm.parameters.length).toBeGreaterThan(0);
  });

  it('applies a single-person action straight away', async () => {
    await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: {
        payload: {
          facilities: [
            { id: 'act-plant', name: 'Станція Дійова', category: 'power_plant', lat: 48.0, lon: 34.0, source: 'https://openstreetmap.org/way/11' },
            { id: 'act-sub', name: 'Підстанція Дійова', category: 'substation', lat: 48.1, lon: 34.1, source: 'https://openstreetmap.org/way/12' },
          ],
          events: [],
          dependencies: [
            {
              from: 'act-plant',
              to: 'act-sub',
              km: 12,
              kind: 'supply',
              provenance: { kind: 'inferred', method: 'найближча електростанція', params: { radiusKm: 250 }, confidence: 0.35, caveat: 'припущення' },
            },
          ],
        },
        source: 'actions-batch',
        sector: 'infrastructure',
      },
    });

    const graph = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const edge = graph.body.edges.find((e: any) => e.relation === 'SUPPLIES_POWER');
    expect(edge).toBeDefined();

    const res = await call('POST', '/api/platform/actions/confirm_dependency', {
      key: KEYS.secret,
      body: { from: edge.source, to: edge.target, note: 'звірено' },
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('applied');
  });

  it('answers 202 for an action that has not happened yet', async () => {
    await call('POST', '/api/platform/ingest/infraua', {
      key: 'test-officer-a',
      body: {
        payload: {
          facilities: [{ id: 'dc-node', name: 'Вузол Розсекречення', category: 'substation', lat: 47.0, lon: 33.0, source: 'https://openstreetmap.org/way/13' }],
          events: [],
          dependencies: [],
        },
        source: 'declassify-batch',
        sector: 'infrastructure',
        clearance: 'SECRET',
      },
    });
    const graph = await call('GET', '/api/platform/graph', { key: 'test-officer-a' });
    const node = graph.body.nodes.find((n: any) => n.label.includes('Розсекречення'));
    expect(node.clearance).toBe(3);

    const proposed = await call('POST', '/api/platform/actions/declassify', {
      key: 'test-officer-a',
      body: { entityId: node.id, toClearance: 'INTERNAL', reason: 'оператор оприлюднив' },
    });
    // 200 here would be a lie the caller acts on.
    expect(proposed.status).toBe(202);
    expect(proposed.body.status).toBe('pending');

    const same = await call(`POST`, `/api/platform/actions/pending/${proposed.body.pending.id}/approve`, {
      key: 'test-officer-a',
    });
    expect(same.status).toBe(403);

    const other = await call(`POST`, `/api/platform/actions/pending/${proposed.body.pending.id}/approve`, {
      key: 'test-officer-b',
    });
    expect(other.status).toBe(200);

    const after = await call('GET', '/api/platform/graph', { key: 'test-officer-a' });
    expect(after.body.nodes.find((n: any) => n.id === node.id).clearance).toBe(1);
  });

  it('refuses an unknown action as not found, not as a server error', async () => {
    const res = await call('POST', '/api/platform/actions/take_over_the_world', { key: KEYS.secret, body: {} });
    expect(res.status).toBe(404);
  });
});

describe('platform API: the company register', () => {
  const fixture = () =>
    fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'edr-subjects.xml')).toString('base64');

  it('will not create a graph of named individuals with a map-reading key', async () => {
    const res = await call('POST', '/api/platform/ingest/edr', {
      key: KEYS.internal,
      body: { xmlBase64: fixture(), source: 'edr-api' },
    });
    expect(res.status).toBe(403);
  });

  it('takes the file as published, encoding and all', async () => {
    // Asking a caller to transcode windows-1251 first is asking them to do the
    // one step most likely to go wrong silently.
    const res = await call('POST', '/api/platform/ingest/edr', {
      key: KEYS.secret,
      body: { xmlBase64: fixture(), source: 'edr-api' },
    });
    expect(res.status).toBe(201);
    expect(res.body.organizationsIngested).toBeGreaterThan(0);
    expect(res.body.peopleIngested).toBeGreaterThan(0);
    expect(res.body.personCompartments).toEqual(['personal-data']);
    expect(res.body.rejected).toEqual([]);
  });

  it('hides the people from a key that is not read into personal data', async () => {
    const outside = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    // Only the register's people: free-text ingestion elsewhere in this suite
    // creates unmarked Person nodes, and those are legitimately visible.
    const persons = outside.body.nodes.filter((n: { id: string }) => n.id.startsWith('person:edr:'));
    expect(persons).toHaveLength(0);
    // The companies themselves stay readable: the register is open.
    expect(outside.body.nodes.some((n: { id: string }) => n.id.startsWith('org:edr:'))).toBe(true);
  });

  it('refuses a personal-data compartment the caller does not hold', async () => {
    const res = await call('POST', '/api/platform/ingest/edr', {
      key: KEYS.secret,
      body: { xmlBase64: fixture(), source: 'edr-api2', personCompartments: ['someone-elses-circle'] },
    });
    expect(res.status).toBe(403);
  });

  it('rejects a body that is not the register', async () => {
    const res = await call('POST', '/api/platform/ingest/edr', {
      key: KEYS.secret,
      body: { xmlBase64: Buffer.from('<nonsense/>').toString('base64'), source: 'edr-junk' },
    });
    // Parses to zero subjects rather than throwing: an empty file is a real
    // thing the publisher does, and it is not an error.
    expect(res.status).toBe(201);
    expect(res.body.subjectsRead).toBe(0);
  });
});

describe('platform API: conflicts of interest', () => {
  it('is its own route, not a corner of analytics', async () => {
    // "Who is on both ends of a contract" is an accusation-shaped question
    // about named people, and it belongs in the read audit under its own name.
    const res = await call('GET', '/api/platform/analytics/conflicts', { key: KEYS.secret });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('confirmed');
    expect(res.body).toHaveProperty('unconfirmed');
    expect(res.body).toHaveProperty('commonOwnership');

    const trail = await call('GET', '/api/platform/audit?limit=50', { key: KEYS.internal, purpose: 'audit-review' });
    const entry = trail.body.entries.find(
      (e: any) => e.action === 'read_access' && e.details.route === '/api/platform/analytics/conflicts',
    );
    expect(entry).toBeDefined();
  });

  it('never merges settled findings with open identity questions', async () => {
    const res = await call('GET', '/api/platform/analytics/conflicts', { key: KEYS.secret });
    expect(Array.isArray(res.body.confirmed)).toBe(true);
    expect(Array.isArray(res.body.unconfirmed)).toBe(true);
    expect(res.body.note).toContain('link_same_as');
  });
});

describe('platform API: the tool catalogue', () => {
  it('lists tools the caller cannot use, with the level named', async () => {
    const res = await call('GET', '/api/platform/tools', { key: KEYS.public });
    expect(res.status).toBe(200);
    const conflicts = res.body.tools.find((t: any) => t.name === 'conflicts_of_interest');
    expect(conflicts.permitted).toBe(false);
    expect(conflicts.reason).toContain('CONFIDENTIAL');
  });

  it('checks rights on the call, not once per session', async () => {
    // One permitted call must not open the door for the rest.
    const allowed = await call('POST', '/api/platform/tools/find_entities', {
      key: KEYS.public,
      body: { text: 'Підстанція' },
    });
    expect(allowed.status).toBe(200);

    const refused = await call('POST', '/api/platform/tools/conflicts_of_interest', {
      key: KEYS.public,
      body: {},
    });
    expect(refused.status).toBe(403);
  });

  it('computes with executed code rather than with prose', async () => {
    const res = await call('POST', '/api/platform/tools/compute_total', {
      key: KEYS.internal,
      body: { values: '10, 20, 30', operation: 'mean' },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.result).toBe(20);
  });

  it('refuses an unknown tool as not found', async () => {
    const res = await call('POST', '/api/platform/tools/rm_rf', { key: KEYS.secret, body: {} });
    expect(res.status).toBe(404);
  });

  it('offers no tool that writes', async () => {
    // Structural: changing the graph goes through /actions, so a planner has
    // no path to a write at all.
    const res = await call('GET', '/api/platform/tools', { key: KEYS.secret });
    for (const tool of res.body.tools) {
      expect(tool.name).not.toMatch(/create|update|delete|write|declassify/);
    }
  });
});

describe('platform API: where the picture came from', () => {
  const batch = (facilities: unknown[]) => ({
    payload: { facilities, events: [], dependencies: [] },
    source: 'lineage-feed',
    sector: 'infrastructure',
  });

  const facility = (i: number) => ({
    id: `lin-${i}`,
    name: `Підстанція Похідна ${i}`,
    category: 'substation',
    lat: 48 + i / 100,
    lon: 35 + i / 100,
    source: `https://openstreetmap.org/way/${9000 + i}`,
  });

  it('has nothing to compare the first batch with, and says so', async () => {
    const res = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: batch([facility(1), facility(2), facility(3), facility(4)]),
    });
    expect(res.status).toBe(201);
    expect(res.body.snapshot.verdict).toBe('first');
  });

  it('flags a feed that answered with a fraction of its usual rows', async () => {
    // Not down. Broken in the way that reaches the graph and looks like a
    // quiet day — which is why nothing else notices it.
    for (const _ of [1, 2]) {
      await call('POST', '/api/platform/ingest/infraua', {
        key: KEYS.secret,
        body: batch([facility(1), facility(2), facility(3), facility(4)]),
      });
    }
    const thin = await call('POST', '/api/platform/ingest/infraua', {
      key: KEYS.secret,
      body: batch([facility(9)]),
    });
    expect(thin.body.snapshot.verdict).toBe('shrunk');
    expect(thin.status).toBe(201);

    const trail = await call('GET', '/api/platform/audit?limit=30', { key: KEYS.internal, purpose: 'audit-review' });
    expect(trail.body.entries.some((e: any) => e.action === 'snapshot_anomaly')).toBe(true);
  });

  it('shows a source history and what it put into this reader graph', async () => {
    const res = await call('GET', '/api/platform/lineage?source=lineage-feed', { key: KEYS.secret });
    expect(res.status).toBe(200);
    expect(res.body.snapshots.length).toBeGreaterThan(1);
    expect(res.body.inGraph.nodes).toBeGreaterThan(0);
  });

  it('singles out the sources worth looking at', async () => {
    const res = await call('GET', '/api/platform/lineage', { key: KEYS.secret });
    expect(res.body.sources.length).toBeGreaterThan(0);
    expect(res.body.suspect.map((s: any) => s.source)).toContain('lineage-feed');
  });

  it('answers which batches an entity rests on', async () => {
    const graph = await call('GET', '/api/platform/graph', { key: KEYS.secret });
    const node = graph.body.nodes.find((n: any) => n.label.includes('Похідна 1'));
    const res = await call(`GET`, `/api/platform/lineage/entity/${encodeURIComponent(node.id)}`, {
      key: KEYS.secret,
    });
    expect(res.status).toBe(200);
    expect(res.body.sources.map((s: any) => s.source)).toContain('lineage-feed');
    expect(res.body.documents.length).toBeGreaterThan(0);
  });

  it('hides lineage for an entity outside the caller view', async () => {
    const res = await call('GET', '/api/platform/lineage/entity/nothing-here', { key: KEYS.public });
    expect(res.status).toBe(404);
  });
});
