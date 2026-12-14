import { baseConfig, defineConfig, prettier } from '../eslint.base.js';

export default defineConfig(baseConfig(import.meta.dirname), prettier);
