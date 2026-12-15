/**
 * Lighthouse CI: the "accessibility >= 95" requirement as an automated gate.
 * Runs against the production build served from ./dist, 3 runs per URL (median wins).
 */
module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: ['http://localhost/index.html', 'http://localhost/index.html?feed=demo'],
      numberOfRuns: 3,
      settings: {
        preset: 'desktop',
        // CI containers have no GPU / sandbox
        chromeFlags: '--headless=new --no-sandbox --disable-gpu',
      },
    },
    assert: {
      assertions: {
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
      },
    },
    upload: {
      // Reports stay in the CI artifact; nothing is published to a public server
      target: 'filesystem',
      outputDir: './.lighthouseci',
    },
  },
};