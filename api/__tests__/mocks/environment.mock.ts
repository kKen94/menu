/** A complete, valid set of the variables the api reads in production, but for the token's file, which has to exist. */
export const ENVIRONMENT = {
  NODE_ENV: 'production',
  PORT: '8080',
  LOG_LEVEL: 'warn',
  APP_VERSION: '1.4.0',
  MENU_DATABASE_URL: 'postgres://menu@db:5432/menu',
  MENU_CLIENT_DIR: '/app/client',
} as const;
