// SQL tokenizer: -- and /* */ comments, strings ('' escapes, across lines),
// quoted identifiers (p), numbers, case-insensitive keywords and types, calls,
// parameters (r: @x, :x, $1, ?).
import { registerLanguage } from './registry.ts';
import type { Language } from './registry.ts';
import { makeTokenizer, words } from './generic.ts';

const KEYWORDS = words('add all alter and any as asc begin between by case cascade check column commit constraint create ' +
  'cross database default delete desc distinct drop else end except exists false foreign from full group having if in ' +
  'index inner insert intersect into is join key left like limit not null offset on or order outer primary references ' +
  'returning right rollback select set table then to transaction true truncate union unique update using values view when ' +
  'where with recursive over partition window trigger procedure function returns declare replace conflict do nothing ' +
  'ilike similar escape materialized lateral fetch next rows only');
const TYPES = words('int integer smallint bigint tinyint serial bigserial decimal numeric real float double precision ' +
  'char varchar nvarchar text boolean bool date time timestamp timestamptz interval uuid json jsonb blob bytea money');

export const tokenizeSQL = makeTokenizer({
  keywords: KEYWORDS,
  types: TYPES,
  caseInsensitive: true,
  tightCalls: true,
  rules: [
    { re: /--.*/y, c: 'c' },
    { re: /\/\*/y, c: 'c', close: '*/', multi: true },
    { re: /[eEnN]?'/y, c: 's', close: "'", esc: 2, multi: true },
    { re: /"/y, c: 'p', close: '"', esc: 2 },
    { re: /`/y, c: 'p', close: '`', esc: 2 },
    { re: /\[[A-Za-z_][\w ]*\]/y, c: 'p' },
    { re: /@@?[A-Za-z_]\w*|(?<!:):[A-Za-z_]\w*|\$\d+|\?/y, c: 'r' },
  ],
});

export const sql: Language = {
  name: 'sql',
  aliases: ['mysql', 'pgsql', 'postgres', 'postgresql', 'sqlite', 'plsql', 'tsql'],
  initialState: '',
  tokenize: tokenizeSQL,
  lineComment: '--',
  blockComment: ['/*', '*/'],
  brackets: '()[]',
  closePairs: { '(': ')', '[': ']', '"': '"', "'": "'", '`': '`' },
  indentAfter: /(?:\(|\b(?:begin|case|then)\b)\s*$/i,
  outdentOn: /^\s*(?:\)|end;?)$/i,
  keywords: [...KEYWORDS].map((k) => k.toUpperCase()).concat([...TYPES].map((t) => t.toUpperCase()),
    ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NOW']),
  snippets: [
    { label: 'select', detail: 'SELECT … FROM … WHERE', body: 'SELECT ${1:*}\nFROM ${2:table}\nWHERE ${3:condition};' },
    { label: 'insert', detail: 'INSERT INTO', body: 'INSERT INTO ${1:table} (${2:columns})\nVALUES (${3:values});' },
    { label: 'update', detail: 'UPDATE … SET', body: 'UPDATE ${1:table}\nSET ${2:column} = ${3:value}\nWHERE ${4:condition};' },
    { label: 'create', detail: 'CREATE TABLE', body: 'CREATE TABLE ${1:name} (\n\tid ${2:INTEGER} PRIMARY KEY,\n\t$0\n);' },
    { label: 'join', detail: 'JOIN … ON', body: 'JOIN ${1:table} ${2:t} ON $2.${3:id} = ${4:other}.$3' },
  ],
};

registerLanguage(sql);
