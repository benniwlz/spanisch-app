import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e', timeout: 40000, fullyParallel: true, workers: 4, reporter: 'list',
  use: { baseURL: 'http://localhost:4173/spanisch-app/', locale: 'de-DE' },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 } } },
    { name: 'macbook', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/spanisch-app/', reuseExistingServer: true },
})
