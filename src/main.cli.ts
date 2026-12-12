#!/usr/bin/env node
import 'reflect-metadata';
import chalk from 'chalk';
import { readFile } from 'node:fs/promises';
import { config } from 'dotenv';
import { getMongoURI } from './shared/helpers/index.js';
import { createDatabaseSchema } from './shared/libs/config/index.js';
import { generateOffers } from './cli/generate-offers.js';
import { importOffersToDatabase } from './cli/import-to-database.js';

const helpText = `
${chalk.bold('Программа для подготовки данных для REST API сервера.')}

Пример запуска: npm run cli -- --import mocks/offers.tsv

Команды:
 ${chalk.green('--version')}                  выводит номер версии
 ${chalk.green('--help')}                     печатает эту справку
 ${chalk.green('--import <filepath>')}        импортирует TSV в MongoDB с настройками из окружения
 ${chalk.green('--generate <n> <filepath> <url>')} генерирует тестовые данные

`;

const getVersion = async (): Promise<string> => {
  const packageFile = new URL('../package.json', import.meta.url);
  const packageInfo = JSON.parse(await readFile(packageFile, 'utf-8')) as { version: string };
  return packageInfo.version;
};

const executeCommand = async (command: string, args: string[]): Promise<void> => {
  if (command === '--help') {
    console.log(helpText);
    return;
  }

  if (command === '--version') {
    console.log(chalk.blue(await getVersion()));
    return;
  }

  if (command === '--import') {
    const [filepath, uri, explicitSalt] = args;
    if (!filepath || (args.length !== 1 && (args.length !== 3 || !uri || !explicitSalt))) {
      throw new Error('Использование: --import <filepath>');
    }
    config();
    const database = createDatabaseSchema();
    if (!uri) {
      database.validate({ allowed: 'strict' });
    }
    const databaseUri = uri ?? getMongoURI(
      database.get('DB_USER'), database.get('DB_PASSWORD'), database.get('DB_HOST'),
      database.get('DB_PORT'), database.get('DB_NAME'),
    );
    const salt = explicitSalt ?? database.get('SALT');
    const offersCount = await importOffersToDatabase(filepath, databaseUri, salt, (count) => {
      console.log(`Обработано предложений: ${count}`);
    });
    console.log(chalk.green(`Импортировано предложений: ${offersCount}`));
    return;
  }

  if (command === '--generate') {
    const [count, filepath, url] = args;
    if (!count || !filepath || !url) {
      throw new Error('Использование: --generate <n> <filepath> <url>');
    }
    const generatedCount = await generateOffers(count, filepath, url);
    console.log(chalk.green(`Сгенерировано предложений: ${generatedCount}`));
    return;
  }

  throw new Error(`Неизвестная команда: ${command}`);
};

const [command = '--help', ...args] = process.argv.slice(2);
executeCommand(command, args).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(chalk.red(message));
  process.exitCode = 1;
});
