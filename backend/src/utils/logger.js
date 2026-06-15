const levels = { info: "INFO", warn: "WARN", error: "ERROR" };

function log(level, ...args) {
  const ts = new Date().toISOString();
  console[level === "ERROR" ? "error" : level === "WARN" ? "warn" : "log"](
    `[${ts}] [${level}]`,
    ...args,
  );
}

export const logger = {
  info: (...args) => log(levels.info, ...args),
  warn: (...args) => log(levels.warn, ...args),
  error: (...args) => log(levels.error, ...args),
};
