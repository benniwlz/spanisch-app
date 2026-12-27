// Abgleich zwischen zwei getrennten Browserprofilen über die echte Dexie-Cloud-Datenbank.
// Nur von Hand: scripts/test-abgleich.sh legt dafür vorübergehend Testnutzer an.
import base from './playwright.config.ts'
export default { ...base, testDir: 'e2e-abgleich', testIgnore: [], timeout: 55000, projects: base.projects!.slice(0, 1), webServer: { command: 'npx vite preview --outDir .testdaten/dist-test --port 4173 --strictPort', url: 'http://localhost:4173/spanisch-app/', reuseExistingServer: false } }
