import { CountriesData } from '@modules/countries/countries.constant';
import Countries from '@modules/countries/entities/countries.entity';
import { Connection } from 'typeorm';

/**
 * Seed the country catalog from `countries.constant.ts`.
 * Create-if-missing by `code` (the unique natural key).
 */
export class CountriesSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Countries);

    let inserted = 0;
    let skipped = 0;

    for (const { code, name } of CountriesData) {
      const country = await repo.findOne({ where: { code } });
      if (country) {
        skipped++;
        continue;
      }

      const nCountry = new Countries();
      nCountry.code = code;
      nCountry.name = name;

      await repo.save(nCountry);
      inserted++;
    }

    return { inserted, updated: 0, skipped };
  }
}
