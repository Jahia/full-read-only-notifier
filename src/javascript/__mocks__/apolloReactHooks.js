// Mock for Apollo hooks/provider. The component imports useQuery/useMutation/
// ApolloClient/ApolloProvider/InMemoryCache from @apollo/client; this single
// mock backs both that module and @apollo/react-hooks via the Vitest aliases
// of vite.config.ts.
//
// Tests override useQuery/useMutation (mockReturnValue) on this module to drive
// the loading / success / error branches.
import React from 'react';
import {vi} from 'vitest';

export const useQuery = vi.fn(() => ({data: undefined, loading: false, error: undefined}));
export const useMutation = vi.fn(() => [vi.fn(), {loading: false}]);

export class ApolloClient {
    constructor() {}
}

export class InMemoryCache {
    constructor() {}
}

export const ApolloProvider = props => React.createElement(React.Fragment, null, props.children);
