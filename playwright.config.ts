import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env['CI'],
    retries: process.env['CI'] ? 1 : 0,
    workers: process.env['CI'] ? 2 : undefined,
    reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'reports/e2e.xml' }]],
    use: {
        baseURL: 'http://127.0.0.1:4200',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'stateful', testMatch: '**/*.e2e.spec.ts', use: { ...devices['Desktop Chrome'] } },
        { name: 'prism', testMatch: '**/*.prism.spec.ts', use: { ...devices['Desktop Chrome'] } },
        {
            name: 'security',
            testMatch: '**/*.security.spec.ts',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: [
        {
            command: 'npm run start:secure',
            url: 'http://127.0.0.1:4200',
            reuseExistingServer: false,
            timeout: 180_000,
        },
        {
            command: 'npm run mock:api',
            url: 'http://127.0.0.1:4010/health',
            reuseExistingServer: !process.env['CI'],
            timeout: 60_000,
        },
        {
            command: 'node e2e/security-api.mjs',
            url: 'http://127.0.0.1:4011/health',
            reuseExistingServer: false,
            timeout: 30_000,
        },
    ],
});
