// اختبارات سلامة المزامنة السحابية (تشغيل فعلي لطبقة supabase-db.js على عميل Supabase مزيّف):
// 1) تحميل كل الحركات بالصفحات بلا حد أقصى صامت، 2) محل المستخدم من بروفايله مع الرجوع للافتراضي،
// 3) بنود الفواتير تُقرأ في loadAll، 4) المزامنة لا تحذف أي سجل سحابي، 5) الحذف المباشر بمعرّف فقط.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const DB_SRC = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const MATH_SRC = fs.readFileSync(new URL('../gold-math.js', import.meta.url), 'utf8');

const DEFAULT_STORE = '11111111-1111-1111-1111-111111111111';
const PROFILE_STORE = '22222222-2222-2222-2222-222222222222';

// عميل Supabase مزيّف: يحترم eq/order/range/maybeSingle/limit ويحفظ أي محاولة حذف.
function makeClient(state) {
    const calls = { deletes: [], ranges: [], upserts: [] };

    function rowsOf(table) {
        if (!state.tables[table]) state.tables[table] = [];
        return state.tables[table];
    }

    function matches(row, filters) {
        return filters.every(function (f) {
            const value = row[f.col];
            if (f.op === 'in') return f.values.indexOf(value) !== -1;
            return value === f.value;
        });
    }

    function run(query) {
        const rows = rowsOf(query.table).filter(function (row) { return matches(row, query.filters); });
        if (query.op === 'delete') {
            const ids = query.filters.filter(function (f) { return f.op === 'in' && f.col === 'id'; })
                .map(function (f) { return f.values; }).flat();
            calls.deletes.push({ table: query.table, ids: ids });
            state.tables[query.table] = rowsOf(query.table).filter(function (row) { return ids.indexOf(row.id) === -1; });
            return { data: null, error: null };
        }
        if (query.op === 'insert') {
            query.rows.forEach(function (row) { rowsOf(query.table).push(Object.assign({ id: row.id || 'ins-' + Math.random().toString(16).slice(2) }, row)); });
            return { data: query.rows, error: null };
        }
        if (query.op === 'upsert') {
            calls.upserts.push({ table: query.table, count: query.rows.length });
            query.rows.forEach(function (row) {
                const list = rowsOf(query.table);
                const idx = list.findIndex(function (r) { return r.id === row.id; });
                if (idx === -1) list.push(Object.assign({}, row)); else list[idx] = Object.assign({}, list[idx], row);
            });
            return { data: query.rows, error: null };
        }
        const sorted = rows.slice();
        query.orders.forEach(function (o) {
            sorted.sort(function (a, b) {
                const av = a[o.col] === undefined ? '' : a[o.col];
                const bv = b[o.col] === undefined ? '' : b[o.col];
                if (av === bv) return 0;
                return (av > bv ? 1 : -1) * o.dir;
            });
        });
        if (query.head) return { data: null, error: null, count: sorted.length };
        let out = sorted;
        if (query.range) {
            calls.ranges.push({ table: query.table, from: query.range[0], to: query.range[1] });
            out = sorted.slice(query.range[0], query.range[1] + 1);
        }
        if (query.limit !== null) out = out.slice(0, query.limit);
        return { data: query.maybeSingle ? (out[0] || null) : out, error: null };
    }

    function queryBuilder(table) {
        const query = { table: table, filters: [], orders: [], range: null, limit: null, op: 'select', rows: [], maybeSingle: false, head: false };
        const api = {
            select: function (cols, opts) { if (opts && opts.head) query.head = true; return api; },
            eq: function (col, value) { query.filters.push({ col: col, op: 'eq', value: value }); return api; },
            in: function (col, values) { query.filters.push({ col: col, op: 'in', values: values }); return api; },
            order: function (col, opts) { query.orders.push({ col: col, dir: opts && opts.ascending === false ? -1 : 1 }); return api; },
            limit: function (n) { query.limit = n; return api; },
            range: function (from, to) { query.range = [from, to]; return api; },
            maybeSingle: function () { query.maybeSingle = true; return api; },
            insert: function (rows) { query.op = 'insert'; query.rows = Array.isArray(rows) ? rows : [rows]; return api; },
            upsert: function (rows) { query.op = 'upsert'; query.rows = Array.isArray(rows) ? rows : [rows]; return api; },
            delete: function () { query.op = 'delete'; return api; },
            then: function (resolve, reject) {
                try { resolve(run(query)); } catch (error) { reject(error); }
            }
        };
        return api;
    }

    const client = {
        from: function (table) { return queryBuilder(table); },
        auth: {
            getSession: async function () { return { data: { session: state.session }, error: null }; },
            getUser: async function () { return { data: { user: state.session ? state.session.user : null }, error: null }; },
            signInWithPassword: async function (payload) { state.session = { user: { id: payload.email, email: payload.email } }; return { data: { user: state.session.user }, error: null }; },
            signOut: async function () { state.session = null; return { error: null }; }
        },
        functions: { invoke: async function () { return { data: {}, error: null }; } }
    };
    return { client: client, calls: calls };
}

function loadDb(state, options) {
    const opts = options || {};
    const fake = makeClient(state);
    const sandbox = {
        console: { log: function () {}, info: function () {}, warn: function () {}, error: function () {} },
        setTimeout: setTimeout,
        clearTimeout: clearTimeout,
        Date: Date,
        Promise: Promise,
        BigInt: BigInt,
        Error: Error,
        Map: Map,
        Set: Set,
        Number: Number,
        String: String,
        Math: Math,
        JSON: JSON,
        isNaN: isNaN,
        parseInt: parseInt
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.localStorage = { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} };
    sandbox.MIZAN_SUPABASE = {
        url: 'https://example.supabase.co',
        anonKey: 'public-anon-key',
        defaultStoreId: DEFAULT_STORE,
        tables: {
            stores: 'mg_stores',
            accounts: 'mg_accounts',
            inventory: 'mg_inventory',
            transactions: 'mg_transactions',
            invoiceItems: 'mg_invoice_items',
            profiles: 'mg_profiles',
            goldPrices: 'mg_gold_price_approvals',
            traderPieces: 'mg_trader_pieces',
            traderSettlements: 'mg_trader_settlements',
            traderSettlementLines: 'mg_trader_settlement_lines'
        }
    };
    sandbox.supabase = { createClient: function () { return fake.client; } };
    vm.createContext(sandbox);
    vm.runInContext(MATH_SRC, sandbox, { filename: 'gold-math.js' });
    vm.runInContext(DB_SRC, sandbox, { filename: 'supabase-db.js' });
    return { sandbox: sandbox, db: sandbox.MizanDB, calls: fake.calls, state: state };
}

function baseState(extra) {
    const state = {
        session: null,
        tables: {
            mg_stores: [
                { id: DEFAULT_STORE, name: 'المحل الرئيسي' },
                { id: PROFILE_STORE, name: 'محل صاحب الحساب' }
            ],
            mg_profiles: [],
            mg_accounts: [],
            mg_inventory: [],
            mg_transactions: [],
            mg_invoice_items: [],
            mg_trader_pieces: [],
            mg_trader_settlements: [],
            mg_trader_settlement_lines: []
        }
    };
    if (extra) Object.keys(extra).forEach(function (key) { state.tables[key] = extra[key]; });
    return state;
}

function txRow(i, storeId) {
    return {
        id: 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'),
        store_id: storeId,
        type: 'بيع',
        payment_method: 'نقدى',
        cash_amount: '10.00',
        total_amount: '10.00',
        tx_date: '2026-12-' + String((i % 28) + 1).padStart(2, '0'),
        created_at: '2026-12-01T00:00:' + String(i % 60).padStart(2, '0') + '.000Z',
        notes: 'حركة رقم ' + i
    };
}

test('loadAll يحمّل كل الحركات بالصفحات بلا حد 500 صامت', async () => {
    const rows = [];
    for (let i = 0; i < 1240; i++) rows.push(txRow(i, DEFAULT_STORE));
    const state = baseState({ mg_transactions: rows });
    const loaded = loadDb(state);
    await loaded.db.init();
    const data = await loaded.db.loadAll();
    assert.equal(data.transactions.length, 1240, 'كل الحركات يجب أن تُحمَّل، لا أول 500 فقط');
    assert.ok(loaded.calls.ranges.filter(r => r.table === 'mg_transactions').length >= 3, 'التحميل يجب أن يتم على أكثر من صفحة');
    const ids = new Set(data.transactions.map(t => t.id));
    assert.equal(ids.size, 1240, 'لا تكرار ولا فقد في الترقيم عبر الصفحات');
});

test('loadAll يرجع بنود الفواتير من mg_invoice_items', async () => {
    const state = baseState({
        mg_transactions: [txRow(1, DEFAULT_STORE)],
        mg_invoice_items: [
            { id: 'ii-1', transaction_id: 'aaaaaaaa-0000-4000-8000-000000000001', store_id: DEFAULT_STORE, item_name: 'خاتم', karat: 21, weight: '5.250', gold_price_per_gram: '4150.00', gold_value: '21787.50', labor_per_gram: '50.00', labor_total: '262.50', line_total: '22050.00', created_at: '2026-12-01T00:00:00.000Z' }
        ]
    });
    const loaded = loadDb(state);
    await loaded.db.init();
    const data = await loaded.db.loadAll();
    assert.equal(Array.isArray(data.invoiceItems), true, 'loadAll يجب أن يرجع قائمة بنود الفواتير');
    assert.equal(data.invoiceItems.length, 1, 'بنود الفواتير المكتوبة سحابيًا يجب أن تُقرأ');
    assert.equal(data.invoiceItems[0].item_name, 'خاتم');
});

test('محل المستخدم يُقرأ من بروفايله في mg_profiles لا من المعرف الثابت', async () => {
    const state = baseState();
    state.session = { user: { id: 'user-1', email: 'owner@mizan.app' } };
    state.tables.mg_profiles = [{ id: 'user-1', role: 'shop_owner', store_id: PROFILE_STORE }];
    state.tables.mg_accounts = [{ id: 'acc-1', store_id: PROFILE_STORE, name: 'عميل المحل', type: 'عميل' }];
    const loaded = loadDb(state);
    const status = await loaded.db.init();
    assert.equal(status.ok, true);
    assert.equal(status.storeId, PROFILE_STORE, 'معرف المحل يجب أن يكون محل صاحب الحساب');
    assert.equal(status.store.name, 'محل صاحب الحساب');
    assert.equal(loaded.db.getStoreId(), PROFILE_STORE);
});

test('الرجوع للمحل الافتراضي عند غياب البروفايل أو غياب محل المستخدم', async () => {
    const noProfile = baseState();
    noProfile.session = { user: { id: 'user-2', email: 'emp@mizan.app' } };
    const a = loadDb(noProfile);
    const statusA = await a.db.init();
    assert.equal(statusA.ok, true);
    assert.equal(statusA.storeId, DEFAULT_STORE, 'بلا بروفايل يُستخدم المحل الافتراضي');

    const missingStore = baseState();
    missingStore.session = { user: { id: 'user-3', email: 'x@mizan.app' } };
    missingStore.tables.mg_profiles = [{ id: 'user-3', role: 'shop_owner', store_id: '33333333-3333-3333-3333-333333333333' }];
    const b = loadDb(missingStore);
    const statusB = await b.db.init();
    assert.equal(statusB.ok, true);
    assert.equal(statusB.storeId, DEFAULT_STORE, 'محل غير موجود في mg_stores يرجع للمحل الافتراضي');
});

test('المزامنة لا تحذف أي سجل سحابي (لا حذف مبني على قائمة محلية ناقصة)', async () => {
    const rows = [];
    for (let i = 0; i < 3; i++) rows.push(txRow(i, DEFAULT_STORE));
    const state = baseState({ mg_transactions: rows });
    const loaded = loadDb(state);
    await loaded.db.init();
    // مزامنة بجهاز فيه حركة واحدة فقط من الثلاث — القديم كان يحذف الاثنتين الأخريين.
    const result = await loaded.db.syncAll({
        accounts: [],
        inventory: [],
        transactions: [{ id: 'aaaaaaaa-0000-4000-8000-000000000000', type: 'بيع', account: '', cash: '10.00', gold: '', date: '2026-12-01', payment: 'نقدى' }],
        traderPieces: [],
        traderSettlements: []
    });
    assert.equal(result.ok, true);
    assert.equal(loaded.calls.deletes.length, 0, 'ممنوع أي حذف سحابي أثناء المزامنة');
    assert.equal(state.tables.mg_transactions.length, 3, 'الحركات السحابية الأخرى يجب أن تبقى كما هي');
});

test('الحذف السحابي المباشر يحذف المعرف المطلوب فقط داخل المحل الحالي', async () => {
    const state = baseState({
        mg_inventory: [
            { id: '11111111-2222-3333-4444-555555555551', store_id: DEFAULT_STORE, name: 'خاتم' },
            { id: '11111111-2222-3333-4444-555555555552', store_id: DEFAULT_STORE, name: 'سلسلة' }
        ]
    });
    const loaded = loadDb(state);
    await loaded.db.init();
    const result = await loaded.db.deleteRows('mg_inventory', ['11111111-2222-3333-4444-555555555551']);
    assert.equal(result.ok, true);
    assert.equal(loaded.calls.deletes.length, 1);
    assert.deepEqual(loaded.calls.deletes[0].ids, ['11111111-2222-3333-4444-555555555551']);
    assert.equal(state.tables.mg_inventory.length, 1, 'سجل واحد فقط يُحذف');
    assert.equal(state.tables.mg_inventory[0].name, 'سلسلة');
});

test('تسجيل الخروج يرجع المحل للافتراضي، والدخول يقرأ محل المستخدم من بروفايله', async () => {
    const state = baseState();
    state.session = null;
    state.tables.mg_profiles = [{ id: 'owner@mizan.app', role: 'shop_owner', store_id: PROFILE_STORE }];
    const loaded = loadDb(state);
    const status = await loaded.db.init();
    assert.equal(status.storeId, DEFAULT_STORE, 'قبل الدخول: المحل الافتراضي');
    await loaded.db.signIn('owner@mizan.app', 'secret');
    assert.equal(loaded.db.getStoreId(), PROFILE_STORE, 'بعد الدخول: محل صاحب الحساب من بروفايله');
    await loaded.db.signOut();
    assert.equal(loaded.db.getStoreId(), DEFAULT_STORE, 'بعد الخروج: رجوع للمحل الافتراضي');
});
