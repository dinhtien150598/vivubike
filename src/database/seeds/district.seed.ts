import { DistrictData } from '@modules/district/district.constant';
import District from '@modules/district/entities/district.entity';
import { difference, uniq } from 'lodash';
import { Connection, In } from 'typeorm';

/**
 * Seed districts from `district.constant.ts`, grouped per organization
 * code like the original boot seeder: query the district codes that
 * already exist for the group, insert only the missing ones.
 */
export class DistrictSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(District);

    const organizationCode = DistrictData.map((i) => i.organizationCode);
    const uniqOrganizationCode = uniq(organizationCode);

    let inserted = 0;
    let skipped = 0;

    for (const code of uniqOrganizationCode) {
      const listDistrict = DistrictData.filter(
        (i) => i.organizationCode === code,
      );
      const listDistrictCode = listDistrict.map((i) => i.code);

      const districts = await repo.find({
        where: { code: In(listDistrictCode) },
        select: ['code'],
      });
      const existingCode = districts.map((i) => i.code).filter((v) => v);
      const missingCode = difference(listDistrictCode, existingCode);

      skipped += listDistrictCode.length - missingCode.length;

      if (!missingCode.length) continue;

      const listSaveDistrict = missingCode.map((districtCode) => {
        const d = DistrictData.filter((i) => i.code === districtCode)[0];
        const nDistrict = new District();
        nDistrict.code = d.code;
        nDistrict.name = d.name;
        nDistrict.organizationId = d.organizationCode;

        return nDistrict;
      });

      await repo.save(listSaveDistrict);
      inserted += listSaveDistrict.length;
    }

    return { inserted, updated: 0, skipped };
  }
}
