import { createDemoWorkspace } from './demoWorkspace.js';

const target = process.argv[2] ?? '.demo-workspace';
const root = await createDemoWorkspace(target);
console.log(`Demo workspace ready: ${root}`);
console.log('Next: npm run demo:serve   (serves public/ on http://127.0.0.1:4173)');