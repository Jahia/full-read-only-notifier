// Lightweight stubs for the @jahia/moonstone components used by the UI.
import React from 'react';

const Field = props => React.createElement(
    'div',
    {'data-testid': 'field'},
    React.createElement('label', null, props.label),
    props.children
);

const Button = props => React.createElement(
    'button',
    {
        type: props.type || 'button',
        disabled: Boolean(props.isDisabled),
        onClick: props.onClick
    },
    props.label
);

const Header = props => React.createElement(
    'header',
    null,
    React.createElement('h1', null, props.title),
    props.mainActions
);

const LayoutContent = React.forwardRef((props, ref) => React.createElement('div', {ref}, props.header, props.children));

const Paper = props => React.createElement('section', null, props.children);

const Typography = props => React.createElement('span', null, props.children);

export {Button, Field, Header, LayoutContent, Paper, Typography};
