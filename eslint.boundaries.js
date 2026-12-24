// The rules of docs/architecture/ENGINEERING_GUIDE.md, section 2, about who may import whom.

/** What each module may import. Every module may also import `shared`. */
const ALLOWED_IMPORTS = {
  identity: [],
  payments: [],
  tenants: ['identity'],
  catalog: ['tenants'],
  scheduling: ['tenants'],
  orders: ['catalog', 'scheduling', 'payments', 'tenants'],
  notifications: ['orders', 'tenants', 'identity'],
  health: [],
  shared: [],
};

const MODULES = Object.keys(ALLOWED_IMPORTS).filter((name) => name !== 'shared');

function forbiddenImports(name) {
  const others = MODULES.filter((other) => other !== name);
  const forbidden = others.filter((other) => !ALLOWED_IMPORTS[name].includes(other));
  return [
    {
      regex: `^(\\.\\./)+(${forbidden.join('|')})/`,
      message: `The module ${name} may not import this one.`,
    },
    {
      regex: `^(\\.\\./)+(${others.join('|')})/(?!index\\.js$)`,
      message: 'Import only the index.js of another module.',
    },
  ];
}

const OUTSIDE_THE_DOMAIN = {
  regex: '^(?!\\./|(\\.\\./)+shared/errors/)',
  message: 'The domain imports only itself and shared/errors.',
};

const QUERY_RULE = [
  'error',
  {
    selector:
      ":matches(MemberExpression[object.property.name='client'], MemberExpression[object.name='client'])",
    message: 'Only a *.repository.ts file queries the database.',
  },
];

/**
 * When two blocks set the same rule for a file, the last one replaces the other instead of adding
 * to it. So each block has the whole list of its files.
 */
export default [
  ...Object.keys(ALLOWED_IMPORTS).map((name) => ({
    files: [`apps/api/src/${name}/**/*.ts`],
    rules: { 'no-restricted-imports': ['error', { patterns: forbiddenImports(name) }] },
  })),
  {
    files: ['apps/api/src/*/domain/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [OUTSIDE_THE_DOMAIN] }] },
  },
  {
    files: ['apps/api/src/*/**/*.ts'],
    // The database service is what the repositories query with.
    ignores: ['**/*.repository.ts', 'apps/api/src/shared/database/**'],
    rules: { 'no-restricted-syntax': QUERY_RULE },
  },
];
