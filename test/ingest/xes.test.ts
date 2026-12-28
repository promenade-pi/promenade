import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as arrow from 'apache-arrow';

// `xes.ts` is written for the bundler and imports without extensions.
registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (e) {
      if (specifier.startsWith('.')) return next(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { ingestXES } = await import('../../src/ingest/xes.ts');

async function ingest(xml: string) {
  const tables: Record<string, any[]> = {};
  const conn = {
    async insertArrowFromIPCStream(ipc: Uint8Array, { name }: { name: string }) {
      (tables[name] ??= []).push(...arrow.tableFromIPC(ipc).toArray().map((r: any) => r.toJSON()));
    },
    async query() {},
  };
  const source = { size: xml.length, async* chunks() { yield new TextEncoder().encode(xml); } };
  const { stats } = await ingestXES({ source, conn, prefix: 't', onProgress: undefined, log: undefined } as any);
  return { stats, traces: (tables.t_trace_raw ?? []).map((r) => [Number(r.trace_idx), r.case_id]) };
}

const name = (v: string) => `<string key="concept:name" value="${v}"/>`;

test('a trace without concept:name keeps its row, so its events stay reachable', async () => {
  const { stats, traces } = await ingest(
    `<log><trace>${name('A')}<event>${name('x')}</event></trace>`
    + `<trace><event>${name('y')}</event></trace><trace/>`
    + `<trace><event>${name('z')}</event>${name('D')}</trace></log>`,
  );
  assert.deepEqual(traces, [[0, 'A'], [1, null], [2, null], [3, 'D']]);
  assert.equal(stats.traces, 4);
  assert.equal(stats.events, 3);
});
