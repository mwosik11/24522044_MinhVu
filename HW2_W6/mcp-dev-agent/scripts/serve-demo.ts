import path from 'node:path';
import { startStaticServer } from './staticServer.js';

const dir = path.join(process.argv[2] ?? '.demo-workspace', 'public');
const { url } = await startStaticServer(dir, Number(process.env.DEMO_PORT ?? 4173));
console.log(`Serving ${dir} at ${url}/  (broken page)  and  ${url}/fixed.html  (accessible page)`);
console.log('Press Ctrl+C to stop.');