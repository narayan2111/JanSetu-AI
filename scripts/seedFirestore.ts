import { loadServerConfig } from '../server/config';
import { FirestoreRepository } from '../server/firestoreRepo';

async function main() {
  const config = loadServerConfig();
  const repo = new FirestoreRepository(config);
  const count = await repo.seedSchemes();
  console.log(`Seeded ${count} welfare schemes into Firestore project ${config.projectId}.`);
}

main().catch((err) => {
  console.error('Firestore seed failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
