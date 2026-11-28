/**
 * Minimal in-memory stand-in for @supabase/supabase-js.
 * Used only by the automated integration test so the API can be verified
 * without touching the live database.
 */

let tables = { users: [], items: [], claims: [] };
let seq = 0;
const uid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function reset() {
  tables = { users: [], items: [], claims: [] };
  seq = 0;
}

// Very small relationship resolver: "reporter:user_id" / "item:item_id"
function project(row, selectStr) {
  if (!row) return row;
  const trimmed = (selectStr || '*').trim();
  if (trimmed === '*' || trimmed.includes('(') || trimmed.includes(':')) return row;
  const cols = trimmed.split(',').map((c) => c.trim()).filter(Boolean);
  if (!cols.length) return row;
  const out = {};
  cols.forEach((c) => {
    if (c in row) out[c] = row[c];
  });
  return out;
}

function resolveRow(tableName, row, selectStr) {
  if (!row) return row;
  const out = { ...row };
  // Honour the embedded column list, e.g. reporter:user_id (id, full_name)
  const relRe = /(\w+):(\w+)\s*\(([^)]*)\)/g;
  let m;
  while ((m = relRe.exec(selectStr)) !== null) {
    const [, alias, fk, cols] = m;
    if (!row[fk]) continue;
    const target = alias === 'item' ? 'items' : 'users';
    const parent = tables[target].find((r) => r.id === row[fk]);
    if (!parent) continue;
    const { password_hash, ...safe } = parent;
    const wanted = cols.split(',').map((c) => c.trim()).filter(Boolean);
    const projected = {};
    wanted.forEach((c) => {
      if (c in safe) projected[c] = safe[c];
    });
    out[alias] = projected;
  }
  if (tableName === 'items' && selectStr.includes('claims')) {
    out.claims = tables.claims
      .filter((c) => c.item_id === row.id)
      .map((c) => {
        const claimant = tables.users.find((u) => u.id === c.claimant_id);
        const { password_hash, ...safe } = claimant || {};
        return { ...c, users: safe };
      });
  }
  return project(out, selectStr);
}

function makeQuery(tableName) {
  const state = {
    filters: [],
    orderBy: [],
    limitN: null,
    op: 'select',
    payload: null,
    selectStr: '*',
    returning: false,
    head: false,
    countExact: false
  };

  const apply = (rows) => {
    let out = rows.filter((row) =>
      state.filters.every((f) => {
        const v = row[f.col];
        switch (f.type) {
          case 'eq': return v === f.val;
          case 'neq': return v !== f.val;
          case 'in': return f.val.includes(v);
          case 'ilike': {
            const needle = String(f.val).replace(/%/g, '').toLowerCase();
            return String(v || '').toLowerCase().includes(needle);
          }
          case 'or': {
            return f.val.some(({ col, needle }) =>
              String(row[col] || '').toLowerCase().includes(needle)
            );
          }
          default: return true;
        }
      })
    );

    for (const { col, ascending } of state.orderBy.slice().reverse()) {
      out = out.slice().sort((a, b) => {
        const av = a[col], bv = b[col];
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * (ascending ? 1 : -1);
      });
    }
    if (state.limitN != null) out = out.slice(0, state.limitN);
    return out;
  };

  const q = {
    select(str = '*', opts = {}) {
      state.selectStr = str;
      if (opts.head) state.head = true;
      if (opts.count === 'exact') state.countExact = true;
      return q;
    },
    insert(rows) {
      state.op = 'insert';
      state.payload = rows;
      return q;
    },
    update(patch) {
      state.op = 'update';
      state.payload = patch;
      return q;
    },
    delete() {
      state.op = 'delete';
      return q;
    },
    eq(col, val) { state.filters.push({ type: 'eq', col, val }); return q; },
    neq(col, val) { state.filters.push({ type: 'neq', col, val }); return q; },
    in(col, val) { state.filters.push({ type: 'in', col, val }); return q; },
    ilike(col, val) { state.filters.push({ type: 'ilike', col, val }); return q; },
    or(expr) {
      const parts = expr.split(',').map((p) => {
        const [col, , ...rest] = p.split('.');
        return { col, needle: rest.join('.').replace(/%/g, '').toLowerCase() };
      });
      state.filters.push({ type: 'or', val: parts });
      return q;
    },
    order(col, opts = {}) {
      state.orderBy.push({ col, ascending: opts.ascending !== false });
      return q;
    },
    limit(n) { state.limitN = n; return q; },

    async single() {
      const res = await q._run();
      const row = Array.isArray(res.data) ? res.data[0] : res.data;
      if (!row) return { data: null, error: { message: 'Row not found', code: 'PGRST116' } };
      return { data: row, error: null };
    },
    async maybeSingle() {
      const res = await q._run();
      const row = Array.isArray(res.data) ? res.data[0] : res.data;
      return { data: row || null, error: null };
    },
    async then(resolve, reject) {
      return q._run().then(resolve, reject);
    },
    async _run() {
      const table = tables[tableName];
      if (state.op === 'insert') {
        const inserted = (Array.isArray(state.payload) ? state.payload : [state.payload]).map((r) => {
          const row = {
            id: r.id || uid(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...r
          };
          table.push(row);
          return row;
        });
        const rows = inserted.map((r) => resolveRow(tableName, r, state.selectStr));
        return { data: state.selectStr === '*' ? rows : rows, error: null };
      }

      if (state.op === 'update') {
        const matched = apply(table);
        matched.forEach((row) => Object.assign(row, state.payload, { updated_at: new Date().toISOString() }));
        return {
          data: matched.map((r) => resolveRow(tableName, r, state.selectStr)),
          error: null
        };
      }

      if (state.op === 'delete') {
        const doomed = apply(table);
        tables[tableName] = table.filter((r) => !doomed.includes(r));
        return { data: doomed, error: null };
      }

      const rows = apply(table);
      if (state.head) {
        return { data: null, error: null, count: rows.length };
      }
      return {
        data: rows.map((r) => resolveRow(tableName, r, state.selectStr)),
        error: null,
        count: state.countExact ? rows.length : null
      };
    }
  };
  return q;
}

module.exports = {
  from: (table) => makeQuery(table),
  storage: {
    from: () => ({
      upload: async () => ({ error: new Error('storage disabled in test') }),
      getPublicUrl: () => ({ data: { publicUrl: '' } })
    })
  },
  _tables: () => tables,
  _reset: reset,
  _uid: uid
};
