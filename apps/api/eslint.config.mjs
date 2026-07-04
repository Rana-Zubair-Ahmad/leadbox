/** @type {import("eslint").Linter.Config} */
module.exports = {
  extends: ["@leadbox/eslint-config/nestjs.js"],
  parserOptions: {
    project: "./tsconfig.json",
    tsconfigRootDir: __dirname,
  },
};
