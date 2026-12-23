const outboxInsert = /\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+_outbox\b/i;

function filename(context) {
  return context.getFilename().replaceAll("\\", "/");
}

function isTestFile(file) {
  return file.endsWith(".test.ts") || file.endsWith(".spec.ts");
}

export const noDirectOutboxInsert = {
  meta: {
    type: "problem",
    docs: { description: "Require publishOutbox for all outbox inserts" },
    messages: { direct: "Use publishOutbox from @amal/events; direct _outbox inserts are forbidden." },
    schema: [],
  },
  create(context) {
    const file = filename(context);
    if (file.endsWith("shared/events/src/index.ts") || isTestFile(file)) return {};
    function inspect(node, value) {
      if (typeof value === "string" && outboxInsert.test(value)) {
        context.report({ node, messageId: "direct" });
      }
    }
    return {
      Literal(node) {
        inspect(node, node.value);
      },
      TemplateElement(node) {
        inspect(node, node.value.raw);
      },
    };
  },
};

export const noDbBatchOutsideExecution = {
  meta: {
    type: "problem",
    docs: { description: "Restrict D1 batch execution to execution layers" },
    messages: { restricted: "db.batch() is restricted to maintenance, repository, and service execution layers." },
    schema: [],
  },
  create(context) {
    const file = filename(context);
    if (
      file.endsWith("apps/backend/src/maintenance.ts") ||
      /apps\/backend\/src\/modules\/[^/]+\/(repositories|services)\//.test(file) ||
      isTestFile(file)
    ) return {};

    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type === "MemberExpression" &&
          !callee.computed &&
          callee.property.type === "Identifier" &&
          callee.property.name === "batch"
        ) {
          context.report({ node, messageId: "restricted" });
        }
      },
    };
  },
};

export default {
  rules: {
    "no-direct-outbox-insert": noDirectOutboxInsert,
    "no-db-batch-outside-execution": noDbBatchOutsideExecution,
  },
};
