// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const HOOK_IDENTIFIER = /^use[A-Z0-9]/;
// Matches a `.use(...)` / `.useSuspense(...)` / `.useChangeStream(...)` member call — the
// shape of a generated Arc query/command proxy hook — as well as bare `useX()` hooks.
const HOOK_MEMBER = /^use([A-Z0-9]|$)/;

// `@injectable` and `@di.injectable` both name `injectable`.
const isStaticIdentifierMember = (node) =>
    node.type === 'MemberExpression' && !node.computed && node.property?.type === 'Identifier';

const nameOfDecorator = (node) => {
    if (node?.type === 'Identifier') return node.name;
    if (node && isStaticIdentifierMember(node)) return node.property.name;
    return undefined;
};

const decoratorName = (decorator) => {
    const expression = decorator.expression;
    if (!expression) return undefined;
    if (expression.type === 'CallExpression') return nameOfDecorator(expression.callee);
    return nameOfDecorator(expression);
};

const hasInjectableDecorator = (classNode) => {
    const decorators = classNode.decorators ?? [];
    return decorators.some((decorator) => decoratorName(decorator) === 'injectable');
};

const isIdentifierMember = (callee) =>
    callee.type === 'MemberExpression' && callee.property?.type === 'Identifier';

const isHookCall = (node) => {
    const callee = node.callee;
    if (!callee) return false;
    if (callee.type === 'Identifier') return HOOK_IDENTIFIER.test(callee.name);
    return isIdentifierMember(callee) && !callee.computed && HOOK_MEMBER.test(callee.property.name);
};

const classTypes = new Set(['ClassDeclaration', 'ClassExpression']);

const isNode = (node) => Boolean(node) && typeof node.type === 'string';

// The values under every key except the parent link, with arrays flattened in order.
const childrenOf = (node) =>
    Object.keys(node)
        .filter((key) => key !== 'parent')
        .flatMap((key) => (Array.isArray(node[key]) ? node[key] : [node[key]]));

// Walk a class body for hook calls, without descending into a nested class (a different
// subject) — but still descend through the view model's own methods and getters.
const forEachHookCall = (node, visit) => {
    if (!isNode(node) || classTypes.has(node.type)) return;
    if (node.type === 'CallExpression' && isHookCall(node)) {
        visit(node);
    }
    for (const child of childrenOf(node)) forEachHookCall(child, visit);
};

const nameOfCallee = (callee) => {
    if (!callee) return undefined;
    if (callee.type === 'Identifier') return callee.name;
    if (isIdentifierMember(callee)) return callee.property.name;
    return undefined;
};

const hookName = (node) => {
    const callee = node.callee;
    if (callee.type === 'Identifier') return callee.name;
    if (isIdentifierMember(callee)) return `.${callee.property.name}`;
    return 'hook';
};

const isViewModelName = (name, registeredViewModels) =>
    /ViewModel$/.test(name) || registeredViewModels.has(name);

// The variable an anonymous class expression is assigned to (`const FooViewModel = class { }`).
const isDeclaratorInitializer = (node) => {
    const parent = node.parent;
    return parent?.type === 'VariableDeclarator' && parent.init === node;
};

const assignedName = (classNode) => {
    if (classNode.type !== 'ClassExpression' || !isDeclaratorInitializer(classNode)) return undefined;
    const id = classNode.parent.id;
    return id?.type === 'Identifier' ? id.name : undefined;
};

// A view model is named `*ViewModel`, decorated with `@injectable`, or registered via `withViewModel`.
const isViewModel = (classNode, registeredViewModels) => {
    const names = [classNode.id?.name, assignedName(classNode)];
    if (names.some((name) => name && isViewModelName(name, registeredViewModels))) return true;
    return hasInjectableDecorator(classNode);
};

// Forbid React hooks (including generated Arc proxies' `.use()`) inside a class that is a
// view model — one registered via `withViewModel`, decorated with `@injectable`, or named
// `*ViewModel`. `react-hooks/rules-of-hooks` does not reliably flag hooks called from class
// methods; a view model must be plain, hook-free TypeScript and receive injected
// abstractions instead.
export const noHooksInViewModel = {
    meta: {
        type: 'problem',
        docs: {
            description: 'Disallow React hooks (including Arc proxy .use()) inside a view model class.',
            recommended: true,
            url: 'https://github.com/Cratis/Components/blob/main/ESLint/README.md',
        },
        schema: [],
        messages: {
            noHook: "Do not call the hook '{{name}}' inside a view model. View models must be plain, hook-free classes — inject the abstraction (IIdentityProvider, IMessenger, a query service) instead.",
        },
    },
    create(context) {
        const registeredViewModels = new Set();
        const classNodes = [];

        const collectClass = (node) => {
            classNodes.push(node);
        };

        const report = (call) => {
            context.report({ node: call, messageId: 'noHook', data: { name: hookName(call) } });
        };

        return {
            CallExpression(node) {
                if (nameOfCallee(node.callee) !== 'withViewModel') return;
                const first = node.arguments[0];
                if (first?.type === 'Identifier') {
                    registeredViewModels.add(first.name);
                }
            },
            ClassDeclaration: collectClass,
            ClassExpression: collectClass,
            'Program:exit'() {
                for (const classNode of classNodes) {
                    if (isViewModel(classNode, registeredViewModels)) forEachHookCall(classNode.body, report);
                }
            },
        };
    },
};

export default noHooksInViewModel;
