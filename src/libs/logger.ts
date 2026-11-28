type Fields = Record<string, unknown>;

/** JSON logger — Workers Logs tự index field, query được theo eventId/correlationId. */
export const createLogger = (base: Fields = {}) => {
  const write = (level: string, msg: string, fields?: Fields) =>
    console.log(JSON.stringify({ level, msg, ...base, ...fields }));
  return {
    info: (msg: string, f?: Fields) => write("info", msg, f),
    warn: (msg: string, f?: Fields) => write("warn", msg, f),
    error: (msg: string, f?: Fields) => write("error", msg, f),
    child: (f: Fields) => createLogger({ ...base, ...f }),
  };
};

export type Logger = ReturnType<typeof createLogger>;
