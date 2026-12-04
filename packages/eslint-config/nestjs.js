import globals from "globals";
import base from "./base.js";

/** Flat config for the NestJS API: base rules plus Jest globals. */
export default [
  ...base,
  {
    languageOptions: {
      globals: { ...globals.jest },
    },
  },
];
