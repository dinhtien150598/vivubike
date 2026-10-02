import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import Commune from './entities/commune.entity';
import { difference, uniq } from 'lodash';
import { CommuneData } from './commune.constant';

@Injectable()
export class CommuneService {
  constructor(
    @InjectRepository(Commune)
    private communeRepository: Repository<Commune>,
  ) {}

  async initCommune(): Promise<void> {
    const districtCode = CommuneData.map((i) => i.districtCode).filter(
      (v) => v,
    );
    const uniqDistrictCode = uniq(districtCode);
    await Promise.all(
      uniqDistrictCode.map(async (code) => {
        const listCommune = CommuneData.filter((i) => i.districtCode === code);
        const listCommuneCode = listCommune.map((i) => i.code);
        const communes = await this.communeRepository.find({
          where: { code: In(listCommuneCode) },
          select: ['code'],
        });

        if (!communes?.length) {
          const listSaveCommune = listCommune.map((c) => {
            const nCommune = new Commune();
            nCommune.code = c.code;
            nCommune.name = c.name;
            nCommune.districtCode = c.districtCode;

            return nCommune;
          });

          await this.communeRepository.save(listSaveCommune);

          return;
        }

        if (communes?.length !== listCommuneCode?.length) {
          const communeCode = communes.map((i) => i.code).filter((v) => v);
          const diffCode = difference(listCommuneCode, communeCode);

          if (diffCode?.length) {
            const gCommune = diffCode.map((code) => {
              const c = CommuneData.filter((i) => i.code === code)[0];
              const nCommune = new Commune();
              nCommune.code = c.code;
              nCommune.name = c.name;
              nCommune.districtCode = c.districtCode;

              return nCommune;
            });

            await this.communeRepository.save(gCommune);
          }
          return;
        }

        return;
      }),
    );
  }

  async allCommuneByDistrict(code: string): Promise<Commune[]> {
    return this.communeRepository.find({
      where: { districtCode: code },
    });
  }
}
