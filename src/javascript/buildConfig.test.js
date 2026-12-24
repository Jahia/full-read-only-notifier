// D4 + F16 — build/dependency "gotchas": these tests read the REAL Vite configuration,
// the Jahia federation plugin it uses and the component source, pinning:
//   1. (D4) CKEditor5 is federated from the richtext-ckeditor5 MF remote, NOT bundled
//      locally: @jahia/vite-federation-plugin maps every bare `ckeditor5` import
//      (including those inside @ckeditor/ckeditor5-react) to that remote, and nothing
//      in the build overrides or aliases it.
//   2. (D4) the module registers itself under appShell.remotes, exposing ./init.
//   3. (F16) the admin panel instantiates its own ApolloClient inline (documented,
//      intentional gotcha that IS still accurate).
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(currentDir, '..', '..');
const readRootFile = file => fs.readFileSync(path.join(rootDir, file), 'utf8');

// The build part of vite.config.ts: the Vitest `test` block maps ckeditor5 to a unit-test mock
const viteBuildConfigSource = readRootFile('vite.config.ts').split(/^\s*test:/m)[0];
const packageJson = JSON.parse(readRootFile('package.json'));
const pluginSource = readRootFile('node_modules/@jahia/vite-federation-plugin/dist/index.js');

describe('Vite config — CKEditor5 module federation (D4)', () => {
    it('maps bare ckeditor5 imports to the richtext-ckeditor5 remote by default', () => {
        // Assert — the Jahia federation plugin declares the remote...
        expect(pluginSource).toMatch(/ckeditor5:\s*"window:appShell\.remotes\.richtextCkeditor5"/);

        // ...and the build neither overrides that remote nor aliases ckeditor5 elsewhere.
        expect(viteBuildConfigSource).toMatch(/jahiaFederationPlugin\(/);
        expect(viteBuildConfigSource).not.toMatch(/ckeditor5/);
        expect(viteBuildConfigSource).not.toMatch(/alias/);
    });

    it('registers the module under appShell.remotes and exposes ./init', () => {
        // Assert — no explicit federation name: the emitted remoteEntry.js registers the
        // module as appShell.remotes["<package.json name>"].
        expect(viteBuildConfigSource).not.toMatch(/\bname\s*:/);
        expect(packageJson.name).toBe('@jahia/full-read-only-notifier');
        expect(viteBuildConfigSource).toMatch(/'\.\/init':\s*'\.\/src\/javascript\/init\.js'/);
    });

    it('does not depend on a vendored ckeditor5 copy', () => {
        // Assert — a "local bundling" regression would add the real ckeditor5 package.
        const allDependencies = {
            ...packageJson.dependencies,
            ...packageJson.devDependencies,
            ...packageJson.peerDependencies
        };
        expect(allDependencies).not.toHaveProperty('ckeditor5');
    });
});

describe('admin panel build/dependency choices (F16)', () => {
    const componentSource = fs.readFileSync(
        path.join(__dirname, 'FullReadOnlyNotifier', 'FullReadOnlyNotifier.jsx'),
        'utf8'
    );

    it('instantiates its own module-level ApolloClient (documented intentional gotcha)', () => {
        expect(componentSource).toMatch(/const client = new ApolloClient\(\{/);
        expect(componentSource).toMatch(/uri:\s*`\$\{window\.contextJsParameters\.contextPath\}\/modules\/graphql`/);
    });

    it('imports CKEditor plugins from the (aliased/federated) ckeditor5 module', () => {
        // The component imports from 'ckeditor5' — which the federation plugin maps to
        // the richtext-ckeditor5 remote (see D4 above); no @ckeditor/ckeditor5-build-*
        // vendored build package is imported anywhere.
        expect(componentSource).toMatch(/from 'ckeditor5'/);
        expect(componentSource).not.toMatch(/@ckeditor\/ckeditor5-build/);
    });
});
