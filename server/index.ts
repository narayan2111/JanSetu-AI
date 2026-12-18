import { createApp } from './app';
import { loadServerConfig } from './config';

const config = loadServerConfig();
const app = createApp({ config });

app.listen(config.port, '0.0.0.0', () => {
  console.log(
    JSON.stringify({
      event: 'server_started',
      port: config.port,
      region: config.region,
      model: config.geminiModel,
      geminiConfigured: Boolean(config.geminiApiKey),
    })
  );
});
