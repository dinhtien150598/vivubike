import { getRepository } from '@common/utils/legacy-repository';
import Rent from '@modules/rent/entities/rent.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTrackingDto } from './dto/create-tracking.dto';
import Tracking from './entities/tracking.entity';

@Injectable()
export class TrackingService {
  constructor(
    @InjectRepository(Tracking)
    private trackingRepository: Repository<Tracking>,
  ) {}

  async create({
    lat,
    long,
    address,
    battery,
    kilomets,
    calories,
    minutes,
    rentId,
  }: CreateTrackingDto): Promise<Tracking> {
    const tracking: Tracking = new Tracking();

    tracking.lat = lat;
    tracking.long = long;
    tracking.address = address;
    tracking.battery = battery;
    tracking.kilomets = kilomets;
    tracking.calories = calories;
    tracking.minutes = minutes;

    const rent: Rent = await getRepository(Rent).findOne({
      where: { id: rentId },
    });

    tracking.rent = rent;

    // return queryRunner.manager.save(tracking);

    return await this.trackingRepository.save(tracking);
  }
}
