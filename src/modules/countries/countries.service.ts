import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CountriesData } from './countries.constant';
import Countries from './entities/countries.entity';

@Injectable()
export class CountriesService {
  constructor(
    @InjectRepository(Countries)
    private countriesRepository: Repository<Countries>,
  ) {}

  async initCountries(): Promise<void> {
    await Promise.all(
      CountriesData.map(async (item) => {
        const { code, name } = item;

        const country = await this.countriesRepository.findOne({
          where: { code: code },
        });

        if (!country) {
          const nCountry = new Countries();
          nCountry.code = code;
          nCountry.name = name;

          await this.countriesRepository.save(nCountry);
        } else {
          country.code = code;

          await this.countriesRepository.save(country);
        }
      }),
    );
    return;
  }

  async allCountries(): Promise<Countries[]> {
    return this.countriesRepository.find({});
  }
}
