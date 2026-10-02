import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { difference, uniq } from 'lodash';
import { In, Repository } from 'typeorm';
import { DistrictData } from './district.constant';
import District from './entities/district.entity';
import { Timeout } from '@nestjs/schedule';

@Injectable()
export class DistrictService {
  constructor(
    @InjectRepository(District)
    private districtRepository: Repository<District>,
  ) {}

  async initDistrict(): Promise<void> {
    const organizationCode = DistrictData.map((i) => i.organizationCode);
    const uniqOrganizationCode = uniq(organizationCode);
    await Promise.all(
      uniqOrganizationCode.map(async (id) => {
        const listDistrict = DistrictData.filter(
          (i) => i.organizationCode === id,
        );
        const listDistrictCode = listDistrict.map((i) => i.code);
        const districts = await this.districtRepository.find({
          where: { code: In(listDistrictCode) },
          select: ['code'],
        });

        if (!districts?.length) {
          const listSaveDistrict = listDistrict.map((d) => {
            const nDistrict = new District();
            nDistrict.code = d.code;
            nDistrict.name = d.name;
            nDistrict.organizationId = d.organizationCode;

            return nDistrict;
          });

          await this.districtRepository.save(listSaveDistrict);

          return;
        }

        if (districts?.length !== listDistrictCode?.length) {
          const districtCode = districts.map((i) => i.code).filter((v) => v);
          const diffId = difference(listDistrictCode, districtCode);

          if (diffId?.length) {
            const gDistrict = diffId.map((id) => {
              const d = DistrictData.filter((i) => i.code === id)[0];
              const nDistrict = new District();
              nDistrict.code = d.code;
              nDistrict.name = d.name;
              nDistrict.organizationId = d.organizationCode;

              return nDistrict;
            });

            await this.districtRepository.save(gDistrict);
          }
          return;
        }

        return;
      }),
    );
  }

  async allDistrictByOrganization(code: string): Promise<District[]> {
    return this.districtRepository.find({
      where: { organizationId: code },
    });
  }
}
