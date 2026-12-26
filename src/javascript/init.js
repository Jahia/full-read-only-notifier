import React from 'react';
import {registry} from '@jahia/ui-extender';
import {Notifications} from '@jahia/moonstone';
import {FullReadOnlyNotifier} from './FullReadOnlyNotifier/FullReadOnlyNotifier';

export default function () {
    window.jahia.i18n.loadNamespaces('full-read-only-notifier');

    registry.add('adminRoute', 'fullReadOnlyNotifierManager', {
        targets: ['administration-sites:10'],
        requiredPermission: 'siteAdminFullReadOnlyNotifier',
        requireModuleInstalledOnSite: 'full-read-only-notifier',
        icon: React.createElement(Notifications),
        label: 'full-read-only-notifier:label',
        isSelectable: true,
        render: () => React.createElement(FullReadOnlyNotifier)
    });
}
