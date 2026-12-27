import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tests/*.test.ts'], setupFiles: ['tests/setup.ts'], onConsoleLog: (l) => !/BroadcastedAndLocal|dexie-cloud/.test(l) } })
