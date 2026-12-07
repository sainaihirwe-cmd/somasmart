/** validate(schema, 'body'|'query'|'params') — replaces the request part with the parsed (stripped, coerced) value. */
export const validate = (schema, part = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[part]);
  if (!result.success) return next(result.error);
  if (part === 'query') {
    // Express 4 allows reassigning req.query
    req.query = result.data;
  } else {
    req[part] = result.data;
  }
  next();
};
