// The React adapter is source-distributed and imports its own CSS Module; type-checking this
// package follows that import. Templates themselves use generated `*.styles.ts` maps instead.
declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}
