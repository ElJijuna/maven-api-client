import { MavenClient } from '../dist/index.js';

const maven = new MavenClient();

maven.on('request', (e) => {
  const status = e.error ? `ERROR ${e.error.message}` : e.statusCode;
  console.log(`  [${status}] ${e.method} ${e.url} (${e.durationMs}ms)`);
});

async function test() {
  // --- ArtifactResource ---

  // All published versions
  const versions = await maven
    .artifact('com.fasterxml.jackson.core', 'jackson-databind')
    .versions();
  console.log('jackson-databind versions count:', versions.length);
  console.log('Last 3 versions:', versions.slice(-3).join(', '));

  // Latest version (highest timestamp)
  const latest = await maven.artifact('com.fasterxml.jackson.core', 'jackson-databind').latest();
  console.log('Latest version:', latest.v);
  console.log('Packaging:', latest.p);
  console.log('Extensions:', latest.ec.join(', '));

  // Specific version metadata
  const v2 = await maven
    .artifact('com.fasterxml.jackson.core', 'jackson-databind')
    .version('2.15.0');
  console.log('Version 2.15.0 id:', v2.id);
  console.log('Version 2.15.0 packaging:', v2.p);

  // Another artifact
  const guavaVersions = await maven.artifact('com.google.guava', 'guava').versions();
  console.log('\ncom.google.guava:guava versions count:', guavaVersions.length);
  console.log('Last 3 versions:', guavaVersions.slice(-3).join(', '));

  // --- Search ---

  const results = await maven.search({ query: 'jackson databind', rows: 5 });
  console.log(`\nSearch "jackson databind" — ${results.response.numFound} total hits:`);
  for (const doc of results.response.docs) {
    console.log(` - ${doc.id}@${doc.latestVersion} (${doc.versionCount} versions)`);
  }

  // Paginate
  const page2 = await maven.search({ query: 'logging', rows: 3, start: 3 });
  console.log(`\nSearch "logging" page 2 (start=3) — ${page2.response.numFound} total hits:`);
  for (const doc of page2.response.docs) {
    console.log(` - ${doc.id}@${doc.latestVersion}`);
  }

  // --- Suggest ---

  const suggestions = await maven.suggest({ query: 'com.fasterxml.jackson', rows: 5 });
  console.log(`\nSuggest "com.fasterxml.jackson" — ${suggestions.response.numFound} hits:`);
  for (const doc of suggestions.response.docs) {
    console.log(` - ${doc.id}`);
  }
}

try {
  await test();
} catch (err) {
  console.error(err);
  process.exit(1);
}
