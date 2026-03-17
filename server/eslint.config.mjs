import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import baseConfig from '../eslint.config.basic.mjs';
import noEventEmitterEmit from './eslint-rules/no-event-emitter-emit.js';

const customPlugin = {
    rules: {
        'no-event-emitter-emit': noEventEmitterEmit,
    },
};

export default [
    ...baseConfig(tsParser, tsPlugin),
    {
        files: ['**/*.ts'],
        plugins: {
            custom: customPlugin,
        },
        rules: {
            'custom/no-event-emitter-emit': 'error',
        },
    },
    {
        files: ['**/event-emitter.utils.ts', '**/*.spec.ts'], // Allow direct emit usage in utility and tests
        plugins: {
            custom: customPlugin,
        },
        rules: {
            'custom/no-event-emitter-emit': 'off',
            'no-restricted-syntax': 'off',
        },
    },
    {
        files: ['**/*.integration.spec.ts'],
        rules: {
            'max-lines': 'off', // Integration tests can be longer since they aren't evaluated as part of the project
        },
    },
];
