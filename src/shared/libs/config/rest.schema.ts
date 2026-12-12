import convict from 'convict';
import validator from 'convict-format-with-validator';

convict.addFormats(validator);

type DatabaseSchema = {
  SALT: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
};

export type RestSchema = DatabaseSchema & {
  PORT: number;
  UPLOAD_DIRECTORY: string;
};

const nonEmptyString = (value: unknown): void => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('A non-empty string is required');
  }
};

const databaseSchema = {
  SALT: {
    doc: 'Salt for password hash',
    format: nonEmptyString,
    env: 'SALT',
    default: null as unknown as string,
    sensitive: true,
  },
  DB_HOST: {
    doc: 'IP address of the database server (MongoDB)',
    format: 'ipaddress',
    env: 'DB_HOST',
    default: null as unknown as string,
  },
  DB_PORT: {
    doc: 'Port of the database server (MongoDB)',
    format: 'port',
    env: 'DB_PORT',
    default: null as unknown as number,
  },
  DB_USER: {
    doc: 'Username to connect to the database',
    format: nonEmptyString,
    env: 'DB_USER',
    default: null as unknown as string,
  },
  DB_PASSWORD: {
    doc: 'Password to connect to the database',
    format: nonEmptyString,
    env: 'DB_PASSWORD',
    default: null as unknown as string,
    sensitive: true,
  },
  DB_NAME: {
    doc: 'Database name (MongoDB)',
    format: nonEmptyString,
    env: 'DB_NAME',
    default: null as unknown as string,
  },
};

// Create the schema after dotenv has loaded the environment.
export const createDatabaseSchema = () => convict<DatabaseSchema>(databaseSchema);

export const createRestSchema = () => convict<RestSchema>({
  ...databaseSchema,
  PORT: {
    doc: 'Port for incoming connections',
    format: 'port',
    env: 'PORT',
    default: null as unknown as number,
  },
  UPLOAD_DIRECTORY: {
    doc: 'Directory for uploaded user files',
    format: nonEmptyString,
    env: 'UPLOAD_DIRECTORY',
    default: null as unknown as string,
  },
});
