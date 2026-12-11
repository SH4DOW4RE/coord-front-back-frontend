import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default defineConfig([
    // Generated files and build artifacts.
    {
        ignores: [
            'node_modules/**',
            '.angular/**',
            'dist/**',
            'out-tsc/**',
            'coverage/**',
            'reports/**',
            'playwright-report/**',
            'test-results/**',
            'src/app/api/schema.generated.ts',
        ],
    },

    // JavaScript and Node.js scripts.
    {
        files: ['**/*.{js,mjs,cjs}'],
        extends: [eslint.configs.recommended],
        languageOptions: {
            globals: globals.node,
        },
        rules: {
            'no-var': 'error',
            'prefer-const': 'error',
            eqeqeq: ['error', 'always'],
            curly: ['error', 'all'],
        },
    },

    // TypeScript, including unit, integration and E2E tests.
    {
        files: ['**/*.ts'],
        extends: [
            eslint.configs.recommended,
            ...tseslint.configs.recommended,
            ...tseslint.configs.stylistic,
        ],
        rules: {
            'no-var': 'error',
            'prefer-const': 'error',
            eqeqeq: ['error', 'always'],
            curly: ['error', 'all'],

            '@typescript-eslint/no-explicit-any': 'error',

            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                },
            ],

            '@typescript-eslint/consistent-type-imports': [
                'error',
                {
                    prefer: 'type-imports',
                    fixStyle: 'separate-type-imports',
                },
            ],

            '@typescript-eslint/no-non-null-assertion': 'error',
        },
    },

    // Angular-specific TypeScript rules.
    {
        files: ['src/**/*.ts'],
        extends: [...angular.configs.tsRecommended],
        processor: angular.createProcessor(),
        rules: {
            '@angular-eslint/component-selector': [
                'error',
                {
                    type: 'element',
                    prefix: 'app',
                    style: 'kebab-case',
                },
            ],

            '@angular-eslint/directive-selector': [
                'error',
                {
                    type: 'attribute',
                    prefix: 'app',
                    style: 'camelCase',
                },
            ],
        },
    },

    // Angular HTML templates.
    {
        files: ['**/*.html'],
        extends: [...angular.configs.templateRecommended],
    },

    // Keep this last to disable formatting-related conflicts.
    prettier,
]);
