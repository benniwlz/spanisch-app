// Dexie Cloud erwartet eine Browserumgebung
const events = { addEventListener() {}, removeEventListener() {} }
Object.assign(globalThis, { self: globalThis, document: { visibilityState: 'visible', ...events }, ...events })
console.debug = () => {}
