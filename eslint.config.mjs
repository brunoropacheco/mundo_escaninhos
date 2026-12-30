import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      '.next/**',
      'dist/**',
      'node_modules/**',
      '_bmad/**',
      '_bmad-output/**',
      'scripts/**',
      'public/sw.js',
    ],
  },
];

export default eslintConfig;
