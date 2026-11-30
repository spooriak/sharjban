import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "src/generated/**", "node_modules/**", "wordpress-bridge/**", "storage/**", "next-env.d.ts"] },
];
export default config;
