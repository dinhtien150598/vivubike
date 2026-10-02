import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { toUpper } from 'lodash';
import { Repository } from 'typeorm';
import Organization from './entities/organization.entity';
import { OrganizationState } from './organization.constant';

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(Organization)
    private organizationRepository: Repository<Organization>,
  ) {}

  async initOrganization(): Promise<void> {
    await Promise.all(
      OrganizationState.map(async (item) => {
        const { code, name, lat, long, countryCode } = item;

        const organization = await this.organizationRepository.findOne({
          where: { code: code },
        });

        if (!organization) {
          const nOrganization = new Organization();
          nOrganization.code = code;
          nOrganization.name = name;
          nOrganization.lat = lat;
          nOrganization.long = long;
          nOrganization.countryCode = countryCode;

          await this.organizationRepository.save(nOrganization);
        } else {
          organization.code = code;
          organization.lat = lat || organization.lat;
          organization.long = long || organization.long;
          organization.countryCode = countryCode;

          await this.organizationRepository.save(organization);
        }
      }),
    );
    return;
  }

  async allOrganization(): Promise<Organization[]> {
    return this.organizationRepository.find({});
  }

  async allOrganizationByCountry(code: string): Promise<Organization[]> {
    return this.organizationRepository.find({
      where: { countryCode: toUpper(code) },
      relations: ['country'],
    });
  }
}
