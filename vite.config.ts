import {fileURLToPath} from 'url';
import {defineConfig} from 'vitest/config';
import jahiaFederationPlugin from '@jahia/vite-federation-plugin';
import sbom from 'rollup-plugin-sbom';

const mock = file => fileURLToPath(new URL(`./src/javascript/__mocks__/${file}`, import.meta.url));

export default defineConfig(({mode}) => ({
    build: {
        outDir: 'src/main/resources/javascript/apps'
    },
    css: {
        // Keep the unhashed class names of the former webpack build (css-loader localIdentName '[local]')
        modules: {generateScopedName: '[local]'}
    },
    // The federation plugin forces a production React build and emits assets,
    // neither of which fits the Vitest run (mode "test")
    plugins: mode === 'test' ? [] : [
        jahiaFederationPlugin({
            exposes: {
                './init': './src/javascript/init.js'
            }
        }),
        sbom({specVersion: '1.4', outDir: 'bom', outFilename: 'bom'})
    ],
    test: {
        globals: true,
        environment: 'jsdom',
        include: ['src/javascript/**/*.test.{js,jsx}'],
        setupFiles: ['./vitest.setup.js'],
        clearMocks: true,
        // Light stubs for the heavy or federated libraries (CKEditor, moonstone, Apollo, i18n)
        alias: [
            {find: /^@apollo\/client$/, replacement: mock('apolloReactHooks.js')},
            {find: /^@apollo\/react-hooks$/, replacement: mock('apolloReactHooks.js')},
            {find: /^@ckeditor\/ckeditor5-react$/, replacement: mock('ckeditorReact.js')},
            {find: /^ckeditor5$/, replacement: mock('ckeditor5.js')},
            {find: /^@jahia\/moonstone$/, replacement: mock('moonstone.js')},
            {find: /^react-i18next$/, replacement: mock('reactI18next.js')}
        ],
        coverage: {
            provider: 'v8',
            include: ['src/javascript/**/*.{js,jsx}'],
            exclude: ['src/javascript/__mocks__/**']
        }
    }
}));
