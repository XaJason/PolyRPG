// AI Generated ESLint rule to disallow calling emit() and emitAsync() on EventEmitter2 instances, encouraging the use of a utility function for better error handling.
const { ESLintUtils } = require("@typescript-eslint/utils");

module.exports = {
  name: "no-event-emitter-emit",
  meta: {
    type: "problem",
    docs: {
      description: "Disallow calling emit() and emitAsync() on EventEmitter2 instances",
      recommended: "error",
    },
    schema: [],
    messages: {
      noEmit: "Calling emit() or emitAsync() on EventEmitter2 instances is not allowed. Use the emitAsyncWithErrorHandling from event-emitter.utils.ts instead.",
    },
  },
  defaultOptions: [],
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();

    function isEventEmitter2(type) {
      if (type.isUnion && type.isUnion()) {
        return type.types.some(isEventEmitter2);
      }

      const symbol = type.getSymbol?.();
      if (!symbol) return false;

      if (symbol.getName() === "EventEmitter2") {
        return true;
      }

      const bases = type.getBaseTypes?.() || [];
      return bases.some(isEventEmitter2);
    }

    return {
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression") return;

        const property = node.callee.property;

        if (property.type !== "Identifier") return;
        if (property.name !== "emit" && property.name !== "emitAsync") return;

        const object = node.callee.object;

        const tsNode = services.esTreeNodeToTSNodeMap.get(object);
        const type = checker.getTypeAtLocation(tsNode);

        if (isEventEmitter2(type)) {
          context.report({
            node: property,
            messageId: "noEmit",
          });
        }
      },
    };
  },
};
