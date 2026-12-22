const { Parser } = require('node-sql-parser');
const parser = new Parser();

const SCHEMA = Object.freeze({
  orders: new Set(['id', 'status', 'payment_status', 'created_at', 'total', 'order_type']),
  order_lines: new Set(['id', 'order_id', 'item_id', 'menu_id', 'label', 'unit_price', 'qty', 'line_total']),
  order_line_components: new Set(['order_line_id', 'item_id', 'quantity']),
  items: new Set(['id', 'category_id', 'name', 'price', 'available']),
  categories: new Set(['id', 'name']),
  stock: new Set(['item_id', 'quantity', 'reserved', 'low_stock_threshold', 'updated_at']),
});
const FUNCTIONS = new Set(['count', 'sum', 'avg', 'min', 'max', 'round', 'date', 'datetime', 'strftime', 'coalesce', 'ifnull', 'nullif', 'lower', 'upper']);
const PARAM_VALUE_TYPES = new Set(['string', 'number', 'boolean']);
const DANGEROUS_TYPES = new Set(['insert', 'replace', 'update', 'delete', 'create', 'alter', 'drop', 'truncate', 'pragma', 'attach', 'detach', 'transaction', 'commit', 'rollback', 'call', 'set', 'use', 'explain']);

function fail(message) { const error = new Error(message); error.status = 400; error.expose = true; throw error; }
function nameOf(value) { return String(value?.value ?? value ?? '').toLowerCase(); }
function projectionName(column) {
  if (column?.as) return nameOf(column.as);
  const expr = column?.expr;
  if (expr?.type === 'column_ref') return nameOf(expr.column);
  return null;
}

function validateCandidate(candidate) {
  if (!candidate || typeof candidate.sql !== 'string' || candidate.sql.length > 12000 || !candidate.sql.trim()) fail('SQL candidat invalide');
  if (!candidate.parameters || typeof candidate.parameters !== 'object' || Array.isArray(candidate.parameters)) fail('Paramètres SQL invalides');
  const paramKeys = Object.keys(candidate.parameters);
  if (paramKeys.some((key) => !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key))) fail('Nom de paramètre invalide');
  for (const value of Object.values(candidate.parameters)) {
    if (value !== null && !PARAM_VALUE_TYPES.has(typeof value)) fail('Type de paramètre interdit');
    if (typeof value === 'string' && value.length > 500) fail('Paramètre trop long');
    if (typeof value === 'number' && !Number.isFinite(value)) fail('Paramètre numérique invalide');
  }

  let ast;
  try { ast = parser.astify(candidate.sql, { database: 'sqlite' }); }
  catch { fail('Syntaxe SQLite invalide ou non prise en charge'); }
  const statements = Array.isArray(ast) ? ast : [ast];
  if (statements.length !== 1 || statements[0]?.type !== 'select') fail('Une seule instruction SELECT est autorisée');
  const referencedParams = new Set();
  const outputs = validateSelectChain(statements[0], referencedParams, 0);
  if (referencedParams.size !== paramKeys.length || paramKeys.some((key) => !referencedParams.has(key))) fail('Les paramètres fournis ne correspondent pas aux placeholders SQL');
  for (const key of referencedParams) if (!Object.prototype.hasOwnProperty.call(candidate.parameters, key)) fail(`Paramètre SQL manquant : ${key}`);
  const firstSelect = statements[0];
  if (!firstSelect.limit) fail('La requête doit inclure LIMIT');
  const limit = firstSelect.limit.value?.[0];
  if (limit?.type !== 'number' || !Number.isInteger(Number(limit.value)) || Number(limit.value) < 1 || Number(limit.value) > 100) fail('LIMIT doit être un entier entre 1 et 100');
  return { sql: candidate.sql, parameters: candidate.parameters, columns: outputs };
}

function validateSelectChain(select, params, depth, inheritedScope = new Map()) {
  if (depth > 12) fail('Imbrication SQL trop profonde');
  if (!select || select.type !== 'select' || select.for_update || select.into) fail('Construction SELECT interdite');
  const current = validateSingleSelect(select, params, depth, inheritedScope);
  if (select._next) {
    if (String(select.set_op || '').toLowerCase() !== 'union all') fail('Seul UNION ALL est autorisé');
    const next = validateSelectChain(select._next, params, depth + 1, inheritedScope);
    if (current.length !== next.length) fail('Branches UNION ALL incompatibles');
  }
  return current;
}

function validateSingleSelect(select, params, depth, inheritedScope) {
  const scope = new Map(inheritedScope);
  if (select.with) {
    if (!Array.isArray(select.with)) fail('CTE invalide');
    for (const cte of select.with) {
      if (cte.recursive || cte.type === 'recursive') fail('WITH RECURSIVE est interdit');
      const cteName = nameOf(cte.name);
      if (!cteName || scope.has(cteName) || SCHEMA[cteName]) fail('Nom de CTE invalide ou masquant');
      const body = cte.stmt?.ast || cte.stmt;
      const resultColumns = validateSelectChain(body, params, depth + 1, new Map(scope));
      const declared = Array.isArray(cte.columns) ? cte.columns.map((column) => nameOf(column.column || column)) : resultColumns;
      if (!declared.length || declared.length !== resultColumns.length || declared.some((name) => !name)) fail('Colonnes de CTE invalides');
      scope.set(cteName, new Set(declared));
    }
  }
  const cteScope = new Map(scope);

  const sources = Array.isArray(select.from) ? select.from : select.from ? [select.from] : [];
  if (sources.length > 8 || sources.slice(1).some((source) => !source.join)) fail('Jointure implicite ou trop de sources interdites');
  for (const source of sources) {
    if (source.type === 'dual' || source.db || source.schema) fail('Source SQL interdite');
    if (source.expr?.ast) {
      const cols = validateSelectChain(source.expr.ast, params, depth + 1, cteScope);
      const alias = nameOf(source.as);
      if (!alias || scope.has(alias)) fail('Alias de table dérivée invalide');
      scope.set(alias, new Set(cols));
      continue;
    }
    const table = nameOf(source.table);
    if (!table || (!SCHEMA[table] && !scope.has(table))) fail(`Table non autorisée : ${table || 'inconnue'}`);
    const alias = nameOf(source.as || source.table);
    if (scope.has(alias)) fail('Alias SQL dupliqué');
    scope.set(alias, scope.get(table) || SCHEMA[table]);
  }
  if (sources.some((source) => source.join && !['INNER JOIN', 'LEFT JOIN'].includes(source.join))) fail('Type de jointure interdit');
  for (let index = 1; index < sources.length; index++) {
    const source = sources[index];
    if (!source.on && !source.using?.length) fail('Chaque jointure doit préciser ON ou USING');
    if (source.using?.length) {
      const right = scope.get(nameOf(source.as || source.table));
      const prior = sources.slice(0, index).map((entry) => scope.get(nameOf(entry.as || entry.table)));
      for (const rawName of source.using) {
        const col = nameOf(rawName);
        if (!right?.has(col) || !prior.some((columns) => columns?.has(col))) fail(`Colonne USING non autorisée : ${col}`);
      }
    }
  }

  const projectionAliases = new Set((select.columns || []).map((col) => projectionName(col)).filter(Boolean));
  inspectExpression(select.columns, scope, new Set(), params, depth);
  inspectExpression(select.where, scope, new Set(), params, depth);
  for (const key of ['groupby', 'having', 'orderby']) inspectExpression(select[key], scope, projectionAliases, params, depth);
  for (const source of (Array.isArray(select.from) ? select.from : select.from ? [select.from] : [])) {
    if (source.on) inspectExpression(source.on, scope, projectionAliases, params, depth);
  }
  return (select.columns || []).map(projectionName);
}

function inspectExpression(value, scope, aliases, params, depth, seen = new Set()) {
  if (value == null || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) { for (const child of value) inspectExpression(child, scope, aliases, params, depth, seen); return; }
  const type = String(value.type || '').toLowerCase();
  if (DANGEROUS_TYPES.has(type)) fail(`Opération SQL interdite : ${type}`);
  if (type === 'select') { validateSelectChain(value, params, depth + 1); return; }
  if (type === 'column_ref') {
    const column = nameOf(value.column);
    const table = nameOf(value.table);
    if (!column || column === '*' || column.includes('*')) fail('Les colonnes génériques sont interdites');
    if (table) {
      const sourceColumns = scope.get(table);
      if (!sourceColumns || !sourceColumns.has(column)) fail(`Colonne non autorisée : ${table}.${column}`);
    } else {
      const matches = [...scope.values()].filter((columns) => columns.has(column));
      if (!matches.length && !aliases.has(column)) fail(`Colonne non autorisée : ${column}`);
      if (matches.length > 1) fail(`Colonne ambiguë : ${column}`);
    }
    return;
  }
  if (type === 'param') { params.add(String(value.value).replace(/^[:@$]/, '')); return; }
  if (type === 'string' || type === 'single_quote_string' || type === 'double_quote_string') fail('Les valeurs texte doivent utiliser des paramètres nommés');
  if (type === 'function' || type === 'aggr_func') {
    if (type === 'function' && value.name?.schema) fail('Fonction qualifiée interdite');
    const fn = type === 'function' ? nameOf(value.name?.name?.[0]) : nameOf(value.name);
    if (!FUNCTIONS.has(fn)) fail(`Fonction non autorisée : ${fn || 'inconnue'}`);
  }
  if (type && !['column_ref', 'param', 'function', 'aggr_func', 'expr', 'binary_expr', 'expr_list', 'number', 'bool', 'boolean', 'null', 'case', 'when', 'cast', 'unary_expr', 'interval', 'star', 'default', 'order_by', 'window_func', 'over', 'asc', 'desc'].includes(type)) {
    fail(`Construction AST non autorisée : ${type}`);
  }
  for (const [key, child] of Object.entries(value)) {
    if (['loc', 'tableList', 'columnList', 'parentheses', 'set_op', '_parentheses', 'options'].includes(key)) continue;
    inspectExpression(child, scope, aliases, params, depth, seen);
  }
}

module.exports = { validateCandidate, SCHEMA, FUNCTIONS };
