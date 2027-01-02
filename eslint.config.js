// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'public/scene/*', 'convex/_generated/*', 'src/scene/sceneHtml.generated.js', 'convex/letterAssets.generated.js', 'web/letter/sw.js'],
  },
]);
