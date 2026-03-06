import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import baseConfig from '../eslint.config.basic.mjs';

export default [
    ...baseConfig(tsParser, tsPlugin),
    {
        files: ['**/*.ts'],
        rules: {
            // Ajoutez ici d'autres règles spécifiques au serveur au besoin
        },
    },
    {
        files: ['**/*.integration.spec.ts'],
        rules: {
            'max-lines': 'off', // Integration tests can be longer since they aren't evaluated as part of the project
        },
    },
];
