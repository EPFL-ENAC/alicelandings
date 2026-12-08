import js from "@eslint/js";
import {
  defineConfigWithVueTs,
  vueTsConfigs,
} from "@vue/eslint-config-typescript";
import prettier from "eslint-plugin-prettier/recommended";
import pluginVue from "eslint-plugin-vue";

export default defineConfigWithVueTs([
  js.configs.recommended,
  pluginVue.configs["flat/recommended"],
  vueTsConfigs.recommended,
  prettier,
  { rules: { "prettier/prettier": "warn" } },
  { ignores: ["**/node_modules/", "**/dist/", "public/**"] },
]);
