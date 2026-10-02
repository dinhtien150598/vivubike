import Commune from '@modules/commune/entities/commune.entity';
import { CommuneData } from '@modules/commune/commune.constant';
import { difference, uniq } from 'lodash';
import { Connection, In } from 'typeorm';

/**
 * Seed communes from `commune.constant.ts` (~10k rows), grouped per
 * district code like the original boot seeder: query the commune codes
 * that already exist for the group, insert only the missing ones.
 * One query pair per district keeps this a plain one-time-script cost.
 */
export class CommuneSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Commune);

    const districtCode = CommuneData.map((i) => i.districtCode).filter(
      (v) => v,
    );
    const uniqDistrictCode = uniq(districtCode);

    let inserted = 0;
    let skipped = 0;

    for (const code of uniqDistrictCode) {
      const listCommune = CommuneData.filter((i) => i.districtCode === code);
      const listCommuneCode = listCommune.map((i) => i.code);

      const communes = await repo.find({
        where: { code: In(listCommuneCode) },
        select: ['code'],
      });
      const existingCode = communes.map((i) => i.code).filter((v) => v);
      const missingCode = difference(listCommuneCode, existingCode);

      skipped += listCommuneCode.length - missingCode.length;

      if (!missingCode.length) continue;

      const listSaveCommune = missingCode.map((communeCode) => {
        const c = CommuneData.filter((i) => i.code === communeCode)[0];
        const nCommune = new Commune();
        nCommune.code = c.code;
        nCommune.name = c.name;
        nCommune.districtCode = c.districtCode;

        return nCommune;
      });

      await repo.save(listSaveCommune);
      inserted += listSaveCommune.length;
    }

    return { inserted, updated: 0, skipped };
  }
}
