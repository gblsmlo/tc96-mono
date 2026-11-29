const noImportMetaEnv = {
  meta: {
    type: 'problem',
    docs: { description: 'Read the bundler env only in the app env module.' },
    messages: {
      direct: 'Read `import.meta.env` only in the app env module (src/env.ts), through createEnv from @tc96/env.',
    },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        const { object, property } = node
        if (
          object.type === 'MetaProperty' &&
          `${object.meta.name}.${object.property.name}` === 'import.meta' &&
          property.type === 'Identifier' &&
          property.name === 'env'
        )
          context.report({ node, messageId: 'direct' })
      },
    }
  },
}

export default {
  meta: { name: 'tc96' },
  rules: { 'no-import-meta-env': noImportMetaEnv },
}
