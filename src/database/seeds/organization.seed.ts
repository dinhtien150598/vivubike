import Organization from '@modules/organization/entities/organization.entity';
import { OrganizationState } from '@modules/organization/organization.constant';
import { Connection } from 'typeorm';

/**
 * Seed the province-level organizations from `organization.constant.ts`.
 * Upsert by `code`: refresh coordinates/country on existing rows
 * (missing lat/long are kept), insert otherwise.
 */
export class OrganizationSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Organization);

    let inserted = 0;
    let updated = 0;

    for (const { code, name, lat, long, countryCode } of OrganizationState) {
      const organization = await repo.findOne({ where: { code } });

      if (!organization) {
        const nOrganization = new Organization();
        nOrganization.code = code;
        nOrganization.name = name;
        nOrganization.lat = lat;
        nOrganization.long = long;
        nOrganization.countryCode = countryCode;

        await repo.save(nOrganization);
        inserted++;
      } else {
        organization.code = code;
        organization.lat = lat || organization.lat;
        organization.long = long || organization.long;
        organization.countryCode = countryCode;

        await repo.save(organization);
        updated++;
      }
    }

    return { inserted, updated, skipped: 0 };
  }
}
