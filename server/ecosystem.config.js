// pm2 ecosystem file — committed to repo, synced to EC2 on every deploy
// Docs: https://pm2.keymetrics.io/docs/usage/application-declaration/
'use strict';

module.exports = {
    apps: [
        {
            name: 'polyrpg-api',
            script: './out/server/app/index.js',
            interpreter: '/usr/bin/node',

            // Fork mode (single process). Switch instances to 'max' and
            // exec_mode to 'cluster' if you need horizontal scaling later.
            instances: 1,
            exec_mode: 'fork',

            // Never watch the filesystem — restarts are triggered by the pipeline
            watch: false,

            // Auto-restart if the process exceeds this memory ceiling
            max_memory_restart: '512M',

            // Structured log files under the deploy directory
            error_file: './logs/error.log',
            out_file: './logs/out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

            env: {
                NODE_ENV: 'production',
                // PORT and all other secrets are supplied via the .env file
                // read by NestJS/dotenv at startup — not hardcoded here.
            },
        },
    ],
};
