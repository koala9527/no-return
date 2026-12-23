import { createServer } from 'vite';

// Override repository dev defaults: never open a desktop browser for acceptance.
const port = Number(process.env.ACCEPTANCE_PORT ?? 4179);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ACCEPTANCE_PORT');
const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: true, open: false } });
await server.listen();
server.printUrls();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await server.close(); });
