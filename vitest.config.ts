import { defineConfig } from 'vitest/config'
// Das Öffnen der Datenbank wartet unter Node bis zu einer Sekunde (im Browser nicht), daher mehr Zeit je Test.
export default defineConfig({ test: { testTimeout: 30000, include: ['tests/*.test.ts'], setupFiles: ['tests/setup.ts'], onConsoleLog: (l) => !/BroadcastedAndLocal|dexie-cloud/.test(l) } })
